import {
  GeminiCallContext,
  geminiGenerate,
  getGeminiFailureFromError,
  getGeminiUsageFromError,
  parseJsonLoose,
  withGeminiUsage,
} from "./gemini";
import {
  DEFAULT_TOTAL_SLIDES,
  buildDeckSystemPrompt,
  clampTotalSlides,
} from "./deck-requirements";
import {
  buildReportSystemPrompt,
  checkReport,
  resolveReportRequirements,
} from "./report-requirements";
import type { ReportCheck, ReportRequirements } from "./report-requirements";
import {
  DeckSpec,
  GeminiFailedCall,
  GeminiUsage,
  ReportSpec,
  SlideSpec,
  deckRepairSchema,
  deckSchema,
  reportSchema,
} from "./types";

const REPAIR_PROMPT = `You are completing an existing college presentation deck.

Return ONLY valid JSON:
{
  "slides": [
    {
      "layout": "bullets | stat | quote | section",
      "kicker": "short label",
      "title": "punchy headline, max 8 words",
      "bullets": ["3 to 4 bullets, each under 12 words"],
      "stat": {"value": "e.g. 85%", "label": "what it means in one line"},
      "quote": "a memorable line",
      "attribution": "who said it",
      "image_query": "2-4 word stock photo search keywords for this section",
      "notes": "2-3 sentences of speaker notes"
    }
  ]
}

Rules:
- Return exactly the requested number of new content slides.
- Continue the deck's argument and never repeat an existing title.
- Bullets must be specific, insightful, and short. No filler.
- Speaker notes must sound like a student explaining the slide naturally.
- Use a layout mix that fits the remaining content.`;

export interface DeckDesignOptions {
  /** Total slides in the final file, including the generated cover. */
  targetSlides?: number;
  /** Call identity for the first design call. */
  call?: GeminiCallContext;
  /** Lazily allocates call identity for the single repair call. */
  repairCall?: () => GeminiCallContext;
}

export interface DeckDesignResult {
  deck: DeckSpec;
  usages: GeminiUsage[];
  failedCalls: GeminiFailedCall[];
  requestedSlides: number;
  countSatisfied: boolean;
}

function collectText(parts: { text?: string }[]): string {
  return parts.map((part) => part.text ?? "").join("");
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase();
}

function trimDeck(deck: DeckSpec, contentSlides: number): DeckSpec {
  if (deck.slides.length <= contentSlides) return deck;
  return { ...deck, slides: deck.slides.slice(0, contentSlides) };
}

function buildRepairUserPrompt(
  deck: DeckSpec,
  missing: number,
  totalSlides: number,
  topic: string,
  requirements: string
): string {
  const contentTarget = totalSlides - 1;
  const outline = deck.slides
    .map((slide, index) => `${index + 1}. ${slide.title} (${slide.layout})`)
    .join("\n");

  return `Deck title: ${deck.title}
Topic: ${topic}
Student requirements: ${requirements || "none"}

The final .pptx must contain exactly ${totalSlides} slides total: 1 generated cover slide plus ${contentTarget} content slides.
The deck already has ${deck.slides.length} content slides:
${outline}

Add exactly ${missing} content slide${missing === 1 ? "" : "s"} that complete the deck.`;
}

async function parseDeckResult(
  parts: { text?: string }[],
  usage: GeminiUsage
): Promise<DeckSpec> {
  try {
    const parsed = deckSchema.safeParse(parseJsonLoose(collectText(parts)));
    if (!parsed.success) {
      throw new Error("The deck designer returned an invalid outline.");
    }
    usage.outputValid = true;
    return parsed.data;
  } catch (error) {
    usage.outputValid = false;
    throw withGeminiUsage(
      error instanceof Error ? error : new Error(String(error)),
      usage
    );
  }
}

export async function designDeck(
  apiKey: string,
  topic: string,
  requirements: string,
  context: string,
  options: DeckDesignOptions = {}
): Promise<DeckDesignResult> {
  const requestedSlides = clampTotalSlides(
    options.targetSlides ?? DEFAULT_TOTAL_SLIDES
  );
  const contentTarget = Math.max(1, requestedSlides - 1);
  const usages: GeminiUsage[] = [];
  const failedCalls: GeminiFailedCall[] = [];

  const userText = `Topic: ${topic}\nDeck length: exactly ${requestedSlides} slides total (1 cover + ${contentTarget} content slides).\nRequirements: ${requirements || "none"}\nStudent notes:\n${context || "none"}`;
  const generateDeck = (call?: GeminiCallContext) =>
    geminiGenerate({
      apiKey,
      system: buildDeckSystemPrompt(requestedSlides),
      contents: [{ role: "user", parts: [{ text: userText }] }],
      json: true,
      temperature: 0.6,
      ...call,
      callType: "deck_design",
    });

  const attemptDeck = async (
    call?: GeminiCallContext
  ): Promise<DeckSpec> => {
    const generated = await generateDeck(call);
    usages.push(generated.usage);
    return parseDeckResult(generated.parts, generated.usage);
  };

  let deck: DeckSpec;
  try {
    deck = await attemptDeck(options.call);
  } catch (firstError) {
    // One retry when generation or parsing fails. If the retry also fails,
    // surface the first error when it was an output/usage error so callers
    // keep the original usage record.
    try {
      deck = await attemptDeck(options.repairCall?.());
    } catch (retryError) {
      throw getGeminiUsageFromError(firstError) ? firstError : retryError;
    }
  }
  deck = trimDeck(deck, contentTarget);

  const missing = contentTarget - deck.slides.length;
  if (missing > 0) {
    let repairUsage: GeminiUsage | null = null;
    try {
      const repair = await geminiGenerate({
        apiKey,
        system: REPAIR_PROMPT,
        contents: [
          {
            role: "user",
            parts: [{ text: buildRepairUserPrompt(deck, missing, requestedSlides, topic, requirements) }],
          },
        ],
        json: true,
        temperature: 0.6,
        ...(options.repairCall?.() ?? {}),
        callType: "deck_design",
      });
      repairUsage = repair.usage;
      usages.push(repair.usage);

      const parsed = deckRepairSchema.safeParse(
        parseJsonLoose(collectText(repair.parts))
      );
      if (!parsed.success) {
        repair.usage.outputValid = false;
      } else {
        repair.usage.outputValid = true;
        const seen = new Set(deck.slides.map((slide) => normalizeTitle(slide.title)));
        const additions: SlideSpec[] = [];
        for (const slide of parsed.data.slides) {
          const key = normalizeTitle(slide.title);
          if (seen.has(key)) continue;
          seen.add(key);
          additions.push(slide);
          if (additions.length === missing) break;
        }
        deck = { ...deck, slides: [...deck.slides, ...additions] };
      }
    } catch (error) {
      if (repairUsage) repairUsage.outputValid = false;
      const failure = getGeminiFailureFromError(error);
      if (failure) failedCalls.push(failure);
      const failedUsage = getGeminiUsageFromError(error);
      if (failedUsage) usages.push(failedUsage);
    }
  }

  deck = trimDeck(deck, contentTarget);

  return {
    deck,
    usages,
    failedCalls,
    requestedSlides,
    countSatisfied: deck.slides.length === contentTarget,
  };
}

export interface ReportDesignOptions {
  /** The student's latest message, used to parse the report contract. */
  message?: string;
  historyMessages?: string[];
  /** Call identity for the first design call. */
  call?: GeminiCallContext;
  /** Lazily allocates call identity for the single repair call. */
  repairCall?: () => GeminiCallContext;
}

export interface ReportDesignResult {
  report: ReportSpec;
  /** Usage from the first design call. Kept for single-call consumers. */
  usage: GeminiUsage;
  usages: GeminiUsage[];
  failedCalls: GeminiFailedCall[];
  requirements: ReportRequirements;
  check: ReportCheck;
}

const REPORT_REPAIR_PROMPT = `You are revising an existing college report so it exactly matches the student's requirements.

Return ONLY valid JSON with the same shape:
{
  "title": "report title",
  "sections": [
    { "heading": "section heading", "paragraphs": ["paragraph one", "paragraph two"] }
  ]
}

Rules:
- Keep existing content that already meets the requirements.
- Fix every listed issue. Do not return commentary.
- The section count includes the Introduction, body sections, Conclusion, and References when those are requested.
- Write 80 to 220 words per paragraph.
- Put one reference per paragraph inside the References section so the count is unambiguous.
- Plain text only: no markdown, no bullet symbols inside paragraphs.`;

function normalizeReportOptions(
  value?: GeminiCallContext | ReportDesignOptions
): ReportDesignOptions {
  if (!value) return {};
  if (
    "call" in value ||
    "message" in value ||
    "historyMessages" in value ||
    "repairCall" in value
  ) {
    return value as ReportDesignOptions;
  }
  return { call: value as GeminiCallContext };
}

function buildReportRepairUserPrompt(
  report: ReportSpec,
  requirements: ReportRequirements,
  check: ReportCheck
): string {
  return `Student requirements:
- Sections: exactly ${requirements.targetSections}${requirements.explicitSections ? " (explicitly requested)" : ""}
- Words: about ${requirements.targetWords}${requirements.explicitWords ? " (explicitly requested)" : ""}
- References: ${requirements.targetReferences}${requirements.explicitReferences ? " (explicitly requested)" : ""}
${requirements.requiredHeadings.length ? `- Required sections: ${requirements.requiredHeadings.join(", ")}` : ""}

Current report:
${JSON.stringify(report)}

Issues to fix:
${check.issues.map((issue) => `- ${issue}`).join("\n")}

Return the corrected full report.`;
}

export async function designReport(
  apiKey: string,
  topic: string,
  requirementsText: string,
  context: string,
  optionsOrCall?: GeminiCallContext | ReportDesignOptions
): Promise<ReportDesignResult> {
  const options = normalizeReportOptions(optionsOrCall);
  const requirements = resolveReportRequirements({
    message: [options.message ?? "", topic].filter(Boolean).join("\n"),
    requirements: requirementsText,
    historyMessages: options.historyMessages,
  });

  const usages: GeminiUsage[] = [];
  const failedCalls: GeminiFailedCall[] = [];
  const userPrompt = `Topic: ${topic}
Requirements: ${requirementsText || "none"}
Parsed length contract: ${requirements.targetSections} sections, about ${requirements.targetWords} words, ${requirements.targetReferences} references.
Student notes:
${context || "none"}`;

  const generateReport = (call?: GeminiCallContext) =>
    geminiGenerate({
      apiKey,
      system: buildReportSystemPrompt(requirements),
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      json: true,
      temperature: 0.5,
      maxOutputTokens: 8192,
      ...call,
      callType: "report_design",
    });

  const parseReport = (
    parts: { text?: string }[],
    usage: GeminiUsage
  ): ReportSpec => {
    try {
      const parsed = reportSchema.safeParse(parseJsonLoose(collectText(parts)));
      if (!parsed.success) {
        throw new Error("The report writer returned an invalid outline.");
      }
      usage.outputValid = true;
      return parsed.data;
    } catch (error) {
      usage.outputValid = false;
      throw withGeminiUsage(
        error instanceof Error ? error : new Error(String(error)),
        usage
      );
    }
  };

  const attemptReport = async (
    call?: GeminiCallContext
  ): Promise<ReportSpec> => {
    const generated = await generateReport(call);
    usages.push(generated.usage);
    return parseReport(generated.parts, generated.usage);
  };

  let report: ReportSpec;
  try {
    report = await attemptReport(options.call);
  } catch (firstError) {
    try {
      report = await attemptReport(options.repairCall?.());
    } catch (retryError) {
      throw getGeminiUsageFromError(firstError) ? firstError : retryError;
    }
  }

  let check = checkReport(report, requirements);
  if (!check.satisfied) {
    let repairUsage: GeminiUsage | null = null;
    try {
      const repair = await geminiGenerate({
        apiKey,
        system: REPORT_REPAIR_PROMPT,
        contents: [
          {
            role: "user",
            parts: [{ text: buildReportRepairUserPrompt(report, requirements, check) }],
          },
        ],
        json: true,
        temperature: 0.4,
        maxOutputTokens: 8192,
        ...(options.repairCall?.() ?? {}),
        callType: "report_design",
      });
      repairUsage = repair.usage;
      usages.push(repair.usage);

      const parsed = reportSchema.safeParse(parseJsonLoose(collectText(repair.parts)));
      if (!parsed.success) {
        repair.usage.outputValid = false;
      } else {
        repair.usage.outputValid = true;
        // Keep whichever draft is closer to the contract; a repair that
        // overshoots length can be worse than the first draft.
        const repairedCheck = checkReport(parsed.data, requirements);
        const score = (candidate: ReportCheck) =>
          candidate.issues.length * 100000 +
          Math.abs(candidate.words - requirements.targetWords);
        if (score(repairedCheck) < score(check)) {
          report = parsed.data;
          check = repairedCheck;
        }
      }
    } catch (error) {
      if (repairUsage) repairUsage.outputValid = false;
      const failure = getGeminiFailureFromError(error);
      if (failure) failedCalls.push(failure);
      const failedUsage = getGeminiUsageFromError(error);
      if (failedUsage) usages.push(failedUsage);
    }
  }

  return {
    report,
    usage: usages[0],
    usages,
    failedCalls,
    requirements,
    check,
  };
}
