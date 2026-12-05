import {
  GeminiCallContext,
  geminiGenerate,
  parseJsonLoose,
  withGeminiUsage,
} from "./gemini";
import { DeckSpec, GeminiUsage, ReportSpec, deckSchema, reportSchema } from "./types";

const DECK_PROMPT = `You are a senior presentation designer for college students.

Return ONLY valid JSON:
{
  "title": "punchy deck title, max 8 words",
  "subtitle": "one clear subtitle",
  "kicker": "short category label",
  "theme": "midnight or light or sunset",
  "cover_query": "2-4 word stock photo search keywords for the cover",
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
- 8 to 9 content slides total.
- Never use generic titles like Introduction, Overview, or Conclusion.
- Include exactly one section slide near the middle, one stat slide, and one quote slide.
- Bullets must be specific, insightful, and short. No filler.
- Speaker notes must sound like a student explaining the slide naturally.
- Choose the theme that fits the topic mood.
- If the student provided notes or requirements, base the content on them.`;

const REPORT_PROMPT = `You are a college assignment report writer.

Return ONLY valid JSON:
{
  "title": "report title",
  "sections": [
    { "heading": "section heading", "paragraphs": ["paragraph one", "paragraph two"] }
  ]
}

Rules:
- 6 to 8 sections including Introduction and Conclusion.
- 1 to 3 paragraphs per section, 60 to 120 words each.
- Academic but clear language, suitable for a college submission.
- Plain text only: no markdown, no bullet symbols inside paragraphs.
- Include a References section with 4 credible sources written as plain lines.
- If the student provided notes or requirements, base the content on them.`;

export interface DeckDesignResult {
  deck: DeckSpec;
  usage: GeminiUsage;
}

export async function designDeck(
  apiKey: string,
  topic: string,
  requirements: string,
  context: string,
  call?: GeminiCallContext
): Promise<DeckDesignResult> {
  const { parts, usage } = await geminiGenerate({
    apiKey,
    system: DECK_PROMPT,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Topic: ${topic}\nRequirements: ${requirements || "none"}\nStudent notes:\n${context || "none"}`,
          },
        ],
      },
    ],
    json: true,
    temperature: 0.9,
    executionId: call?.executionId,
    callType: "deck_design",
    callIndex: call?.callIndex,
  });
  try {
    const text = parts.map((part) => part.text ?? "").join("");
    const parsed = deckSchema.safeParse(parseJsonLoose(text));
    if (!parsed.success) {
      throw new Error("The deck designer returned an invalid outline.");
    }
    usage.outputValid = true;
    return { deck: parsed.data, usage };
  } catch (error) {
    usage.outputValid = false;
    throw withGeminiUsage(
      error instanceof Error ? error : new Error(String(error)),
      usage
    );
  }
}

export interface ReportDesignResult {
  report: ReportSpec;
  usage: GeminiUsage;
}

export async function designReport(
  apiKey: string,
  topic: string,
  requirements: string,
  context: string,
  call?: GeminiCallContext
): Promise<ReportDesignResult> {
  const { parts, usage } = await geminiGenerate({
    apiKey,
    system: REPORT_PROMPT,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Topic: ${topic}\nRequirements: ${requirements || "none"}\nStudent notes:\n${context || "none"}`,
          },
        ],
      },
    ],
    json: true,
    temperature: 0.8,
    executionId: call?.executionId,
    callType: "report_design",
    callIndex: call?.callIndex,
  });
  try {
    const text = parts.map((part) => part.text ?? "").join("");
    const parsed = reportSchema.safeParse(parseJsonLoose(text));
    if (!parsed.success) {
      throw new Error("The report writer returned an invalid outline.");
    }
    usage.outputValid = true;
    return { report: parsed.data, usage };
  } catch (error) {
    usage.outputValid = false;
    throw withGeminiUsage(
      error instanceof Error ? error : new Error(String(error)),
      usage
    );
  }
}
