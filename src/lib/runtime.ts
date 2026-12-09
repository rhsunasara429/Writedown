import {
  GeminiCallContext,
  GeminiContent,
  GeminiPart,
  GeminiTool,
  geminiGenerate,
  getGeminiFailureFromError,
  getGeminiUsageFromError,
} from "./gemini";
import {
  Agent,
  AgentExecutionUsage,
  Artifact,
  ExecutionMeasurement,
  ExecutionMetrics,
  GeminiCallType,
  GeminiFailedCall,
  GeminiUsage,
  MeasurementContext,
  ReplySource,
  Skill,
} from "./types";
import { designDeck, designReport } from "./design";
import { resolveDeckTarget } from "./deck-requirements";
import {
  buildAnswerRequirementsBlock,
  checkAnswer,
  hasAnswerRequirements,
  resolveAnswerRequirements,
} from "./answer-requirements";
import type { AnswerRequirements } from "./answer-requirements";
import {
  buildResearchRequirementsBlock,
  resolveResearchRequirements,
} from "./research-requirements";
import type { ResearchRequirements } from "./research-requirements";
import {
  resolveReportRequirements,
} from "./report-requirements";
import type { ReportRequirements } from "./report-requirements";
import { searchWeb } from "./search";
import type { SearchResult } from "./search";
import {
  aggregateUsage,
  countWords,
  deriveTaskSuccess,
  outputShapeFromArtifacts,
} from "./usage-summary";

export interface RunInput {
  apiKey: string;
  agent: Agent;
  history: { role: "user" | "assistant"; content: string }[];
  uploads: { filename: string; content: string }[];
  message: string;
}

export interface RunOutput {
  reply: string;
  artifacts: Artifact[];
  usage: AgentExecutionUsage;
}

interface MeasurementSink {
  allocate(callType: GeminiCallType): GeminiCallContext;
  addUsage(usage: GeminiUsage): void;
  addFailedCall(failure: GeminiFailedCall): void;
  addToolError(): void;
  addSearch(resultCount: number): void;
}

const PRESENTATION_TOOL = {
  name: "create_presentation",
  description:
    "Create a downloadable PowerPoint (.pptx) presentation. Use when the student asks for slides, a PPT, a deck, or a presentation.",
  parameters: {
    type: "OBJECT",
    properties: {
      topic: { type: "STRING", description: "The presentation topic or title" },
      requirements: {
        type: "STRING",
        description:
          "Specific requirements copied from the student: audience, slide count, style, content to include. Empty string if none.",
      },
      slide_count: {
        type: "INTEGER",
        description:
          "Total number of slides the student explicitly asked for, including the cover slide. Omit if the student did not specify a count.",
      },
    },
    required: ["topic"],
  },
};

const REPORT_TOOL = {
  name: "create_report",
  description:
    "Create a downloadable Word (.docx) report or written assignment. Use when the student asks for a report, write-up, essay, or assignment document.",
  parameters: {
    type: "OBJECT",
    properties: {
      topic: { type: "STRING", description: "The report topic or title" },
      requirements: {
        type: "STRING",
        description:
          "Specific requirements copied from the student: word count, sections, references, format, tone. Empty string if none.",
      },
    },
    required: ["topic"],
  },
};

const SEARCH_TOOL = {
  name: "web_search",
  description:
    "Search the web for current information and real source URLs. Use for recent facts, statistics, references, or links.",
  parameters: {
    type: "OBJECT",
    properties: {
      query: { type: "STRING", description: "The search query" },
    },
    required: ["query"],
  },
};

type ToolName = "create_presentation" | "create_report" | "web_search";

interface RequiredTool {
  name: ToolName;
  directive: string;
}

const CREATE_VERB =
  /\b(make|create|build|design|generate|prepare|produce|draft|write|give\s+me|i\s+need|i\s+want|can\s+you|please)\b/i;
const ASK_VERB =
  /\b(make|create|build|design|generate|prepare|produce|give\s+me|i\s+need|i\s+want|can\s+you|please)\b/i;
const PPT_NOUN = /\b(ppt|pptx|powerpoint|slides?|slide\s*deck|deck)\b/i;
const PRESENTATION_NOUN = /\bpresentations?\b/i;
const EXPLICIT_SLIDES = /\b\d{1,2}\s*[- ]?\s*slides?\b/i;
const PPT_WITH_TOPIC = /\b(?:slides?|slide\s*deck|deck)\s+(?:on|about)\b/i;
const REPORT_NOUN = /\b(report|essay|write[- ]?up|written\s+assignment|assignment\s+document)\b/i;
const REPORT_WITH_TOPIC = /(?:^|\bplease\s+)(?:write\s+)?(?:a\s+)?report\s+(?:on|about)\b/i;
const REPORT_SIZE = /\b\d{1,4}\s*[- ]?\s*(?:words?|sections?)\b/i;
const SOURCE_REQUEST =
  /\b(sources?|links?|references?|citations?|cite|urls?|bibliography|works\s+cited)\b/i;
const SEARCH_VERB = /\b(find|search|look\s+up|gather|research)\b/i;
const CURRENT_INFO =
  /\b(latest|recent|current|today|this\s+year|20[2-9]\d|statistics?|stats|news)\b/i;

function buildTools(skills: Skill[]): GeminiTool[] | undefined {
  const declarations = [];
  if (skills.includes("ppt")) declarations.push(PRESENTATION_TOOL);
  if (skills.includes("report")) declarations.push(REPORT_TOOL);
  if (skills.includes("web")) declarations.push(SEARCH_TOOL);
  return declarations.length ? [{ functionDeclarations: declarations }] : undefined;
}

function detectRequiredTools(message: string, skills: Skill[]): RequiredTool[] {
  const required: RequiredTool[] = [];

  if (skills.includes("ppt")) {
    const looksLikeDeck =
      (PPT_NOUN.test(message) &&
        (ASK_VERB.test(message) ||
          EXPLICIT_SLIDES.test(message) ||
          PPT_WITH_TOPIC.test(message))) ||
      (PRESENTATION_NOUN.test(message) && CREATE_VERB.test(message));
    if (looksLikeDeck) {
      required.push({
        name: "create_presentation",
        directive:
          "Call create_presentation now. Do not reply with an outline or a promise; create the .pptx file.",
      });
    }
  }

  if (skills.includes("report")) {
    const looksLikeReport =
      REPORT_NOUN.test(message) &&
      (CREATE_VERB.test(message) ||
        REPORT_SIZE.test(message) ||
        REPORT_WITH_TOPIC.test(message));
    if (looksLikeReport) {
      required.push({
        name: "create_report",
        directive:
          "Call create_report now. Copy the student's word count, section count, and reference requirements into the requirements field. Do not reply with an outline; create the .docx file.",
      });
    }
  }

  if (
    skills.includes("web") &&
    (SOURCE_REQUEST.test(message) ||
      SEARCH_VERB.test(message) ||
      CURRENT_INFO.test(message))
  ) {
    required.push({
      name: "web_search",
      directive:
        "Call web_search now with a focused query. The student asked for current information or sources; never answer from memory alone.",
    });
  }

  return required;
}

function uploadsContext(uploads: { filename: string; content: string }[]): string {
  return uploads
    .slice(-3)
    .map((upload) => `--- ${upload.filename} ---\n${upload.content.slice(0, 6000)}`)
    .join("\n\n");
}

function buildRequirementBlocks(input: {
  message: string;
  skills: Skill[];
  historyUserMessages: string[];
  requiredTools: RequiredTool[];
  deckSlides: number;
  reportPlan: ReportRequirements;
  researchPlan: ResearchRequirements;
  answerPlan: AnswerRequirements;
}): string[] {
  const blocks: string[] = [];

  if (input.requiredTools.length) {
    blocks.push(
      `Required tool calls for this request: ${input.requiredTools
        .map((tool) => tool.name)
        .join(", ")}. Call them before replying. A text-only answer is a failure for this request.`
    );
  }

  const requiredNames = new Set(input.requiredTools.map((tool) => tool.name));

  if (input.skills.includes("ppt") && requiredNames.has("create_presentation")) {
    blocks.push(
      `Presentation length contract: the final .pptx must contain exactly ${input.deckSlides} slides total, including one cover slide. Pass slide_count=${input.deckSlides} and copy the student's exact wording into requirements.`
    );
  }

  if (input.skills.includes("report") && requiredNames.has("create_report")) {
    const plan = input.reportPlan;
    const sectionRule = plan.explicitSections
      ? `exactly ${plan.targetSections} sections`
      : `about ${plan.targetSections} sections`;
    const wordRule = plan.explicitWords
      ? `about ${plan.targetWords} words`
      : `about ${plan.targetWords} words by default`;
    const referenceRule = plan.explicitReferences
      ? `${plan.targetReferences} references`
      : `${plan.targetReferences} references by default`;
    const headings = plan.requiredHeadings.length
      ? ` Required sections: ${plan.requiredHeadings.join(", ")}.`
      : "";
    blocks.push(
      `Report contract: ${sectionRule}, ${wordRule}, ${referenceRule}.${headings} Copy this contract into the create_report requirements field; the student's current message wins over defaults.`
    );
  }

  if (input.skills.includes("web") && requiredNames.has("web_search")) {
    blocks.push(buildResearchRequirementsBlock(input.researchPlan));
  }

  if (input.skills.includes("chat") && input.requiredTools.length === 0) {
    const answerBlock = buildAnswerRequirementsBlock(input.answerPlan);
    if (answerBlock) blocks.push(answerBlock);
  }

  return blocks;
}

function buildSystem(
  agent: Agent,
  skills: Skill[],
  uploads: RunInput["uploads"],
  requirementBlocks: string[]
): string {
  const lines = [
    `You are ${agent.name} ${agent.emoji}, a personal study agent for a college student.`,
    agent.tagline ? `Tagline: ${agent.tagline}` : "",
    `Creator's instructions:\n${agent.instructions}`,
    `Today's date: ${new Date().toISOString().slice(0, 10)}.`,
  ];
  if (uploads.length) {
    lines.push(`Student's uploaded material (use it when relevant):\n${uploadsContext(uploads)}`);
  } else {
    lines.push("The student has not uploaded any material yet.");
  }
  const toolNames = [];
  if (skills.includes("ppt")) toolNames.push("create_presentation");
  if (skills.includes("report")) toolNames.push("create_report");
  if (skills.includes("web")) toolNames.push("web_search");
  lines.push(
    `Available tools: ${toolNames.length ? toolNames.join(", ") : "none"}.`
  );
  lines.push(`Rules:
- Use create_presentation for slides/PPT/presentation requests.
- Use create_report for reports, essays, or written assignments.
- Use web_search when current information is needed, and cite the real URLs from the tool response.
- If the student asks for a file, call the matching tool instead of replying with an outline, a plan, or a promise.
- Copy the student's explicit constraints (audience, topic focus, slide count, word count, sections, references, tone) into the tool's requirements field instead of paraphrasing them away.
- After a file is created, tell the student it is ready to download in one short sentence and mention the actual counts from the tool response. If requirements_met or count_satisfied is false, state the real counts.
- Never invent file links or source URLs. Only cite URLs returned by web_search.
- If a tool call fails, tell the student the real failure instead of claiming the file exists.
- Keep replies concise, clear, and student-friendly.`);
  if (requirementBlocks.length) {
    lines.push(
      `Student requirements extracted by the runtime (these override conflicting creator instructions):\n\n${requirementBlocks.join("\n\n")}`
    );
  }
  return lines.filter(Boolean).join("\n\n");
}

interface DeckCountResult {
  requested: number;
  actual: number;
  satisfied: boolean;
}

interface ToolExecutionResult {
  response: Record<string, unknown>;
  artifact?: Artifact;
  deckCount?: DeckCountResult;
  sources?: SearchResult[];
}

function topicFromMessage(message: string): string {
  let text = message.replace(/\s+/g, " ").trim();
  text = text.replace(
    /^(?:please\s+)?(?:can\s+you\s+)?(?:make|create|build|design|generate|prepare|produce|write|draft|give\s+me)\s+(?:me\s+)?(?:an?|the)?\s*/i,
    ""
  );
  text = text.replace(/^\d+\s*[- ]?\s*(?:slide|page)s?\s*/i, "");
  text = text.replace(
    /^(?:ppt|pptx|powerpoint|presentation|slide\s*deck|deck|report|essay)\s*(?:on|about|for)?\s*/i,
    ""
  );
  return (text || message).slice(0, 200).trim();
}

function searchQueryFromMessage(message: string): string {
  const query = message
    .replace(/\b(?:find|search(?:\s+for)?|look\s+up|gather|get)\b/gi, " ")
    .replace(/\b(?:me|please|can\s+you|could\s+you)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (query || message).slice(0, 220).trim();
}

function deterministicToolArgs(
  name: ToolName,
  message: string,
  deckSlides: number
): Record<string, unknown> {
  if (name === "create_presentation") {
    return {
      topic: topicFromMessage(message),
      requirements: message,
      slide_count: deckSlides,
    };
  }
  if (name === "create_report") {
    return { topic: topicFromMessage(message), requirements: message };
  }
  return { query: searchQueryFromMessage(message) };
}

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  apiKey: string,
  uploads: RunInput["uploads"],
  userMessage: string,
  historyMessages: string[],
  sink: MeasurementSink
): Promise<ToolExecutionResult> {
  const topic = typeof args.topic === "string" ? args.topic.trim() : "";
  const requirements = typeof args.requirements === "string" ? args.requirements.trim() : "";
  const context = uploadsContext(uploads);

  if (name === "create_presentation") {
    if (!topic) {
      sink.addToolError();
      return { response: { error: "A topic is required." } };
    }
    try {
      const targetSlides = resolveDeckTarget({
        message: userMessage,
        requirements,
        toolSlideCount: args.slide_count,
        historyMessages,
      });
      const design = await designDeck(apiKey, topic, requirements, context, {
        targetSlides,
        call: sink.allocate("deck_design"),
        repairCall: () => sink.allocate("deck_design"),
      });
      design.usages.forEach((usage) => sink.addUsage(usage));
      design.failedCalls.forEach((failure) => sink.addFailedCall(failure));

      const totalSlides = design.deck.slides.length + 1;
      const countSatisfied =
        design.countSatisfied && totalSlides === design.requestedSlides;

      return {
        response: {
          status: "created",
          title: design.deck.title,
          slide_count: totalSlides,
          content_slide_count: design.deck.slides.length,
          requested_slide_count: design.requestedSlides,
          count_satisfied: countSatisfied,
          note: countSatisfied
            ? "The .pptx file is ready for the student to download."
            : `The .pptx file is ready, but it contains ${totalSlides} slides instead of the ${design.requestedSlides} requested. Tell the student the actual count.`,
        },
        artifact: { kind: "pptx", deck: design.deck },
        deckCount: {
          requested: design.requestedSlides,
          actual: totalSlides,
          satisfied: countSatisfied,
        },
      };
    } catch (error) {
      const failure = getGeminiFailureFromError(error);
      if (failure) sink.addFailedCall(failure);
      const usage = getGeminiUsageFromError(error);
      if (usage) sink.addUsage(usage);
      sink.addToolError();
      return {
        response: {
          error: error instanceof Error ? error.message : "Tool failed.",
        },
      };
    }
  }

  if (name === "create_report") {
    if (!topic) {
      sink.addToolError();
      return { response: { error: "A topic is required." } };
    }
    try {
      const design = await designReport(apiKey, topic, requirements, context, {
        message: userMessage,
        historyMessages,
        call: sink.allocate("report_design"),
        repairCall: () => sink.allocate("report_design"),
      });
      design.usages.forEach((usage) => sink.addUsage(usage));
      design.failedCalls.forEach((failure) => sink.addFailedCall(failure));

      const check = design.check;
      return {
        response: {
          status: "created",
          title: design.report.title,
          section_count: check.sections,
          word_count: check.words,
          reference_count: check.references,
          requirements_met: check.satisfied,
          note: check.satisfied
            ? "The .docx file is ready for the student to download."
            : `The .docx file is ready, but it does not fully match the request: ${check.issues.join(
                " "
              )} Tell the student the actual counts.`,
        },
        artifact: { kind: "docx", report: design.report },
      };
    } catch (error) {
      const failure = getGeminiFailureFromError(error);
      if (failure) sink.addFailedCall(failure);
      const usage = getGeminiUsageFromError(error);
      if (usage) sink.addUsage(usage);
      sink.addToolError();
      return {
        response: {
          error: error instanceof Error ? error.message : "Tool failed.",
        },
      };
    }
  }

  if (name === "web_search") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    if (!query) {
      sink.addToolError();
      return { response: { error: "A query is required." } };
    }
    const researchPlan = resolveResearchRequirements({ message: userMessage });
    try {
      const outcome = await searchWeb(apiKey, query, researchPlan.targetSources, {
        ...sink.allocate("chat"),
        callType: "chat",
      });
      if (outcome.usage) sink.addUsage(outcome.usage);
      if (outcome.failedCall) sink.addFailedCall(outcome.failedCall);
      sink.addSearch(outcome.results.length);

      const requested = researchPlan.explicitSources
        ? `The student asked for ${researchPlan.targetSources} source${
            researchPlan.targetSources === 1 ? "" : "s"
          }.`
        : "";
      return {
        response: {
          provider: outcome.provider,
          searched_for: query,
          results: outcome.results,
          summary: outcome.summary.slice(0, 4000),
          note: outcome.results.length
            ? `${requested} Cite the actual URLs in results and summarize what they say.`
            : "The search returned no verifiable results. Tell the student no sources were found; do not invent links.",
        },
        sources: outcome.results,
      };
    } catch (error) {
      const failure = getGeminiFailureFromError(error);
      if (failure) sink.addFailedCall(failure);
      const usage = getGeminiUsageFromError(error);
      if (usage) sink.addUsage(usage);
      sink.addToolError();
      return {
        response: {
          error: error instanceof Error ? error.message : "Search failed.",
        },
      };
    }
  }

  sink.addToolError();
  return { response: { error: `Unknown tool: ${name}` } };
}

function cleanReply(value: string): string {
  return value
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^---+$/gm, "")
    .replace(/^[*-]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeUrlKey(url: string): string {
  return url.trim().toLowerCase().replace(/[.,;:]+$/, "");
}

function appendSourceList(
  reply: string,
  sources: SearchResult[],
  target: number
): string {
  const urlPattern = /https?:\/\/[^\s)\]}>"']+/g;
  const existing = new Set(
    (reply.match(urlPattern) ?? []).map((url) => normalizeUrlKey(url))
  );
  if (existing.size >= target) return reply;

  const additions: SearchResult[] = [];
  for (const source of sources) {
    const key = normalizeUrlKey(source.url);
    if (!key || existing.has(key)) continue;
    existing.add(key);
    additions.push(source);
    if (existing.size >= target) break;
  }
  if (!additions.length) return reply;

  const lines = additions.map(
    (source, index) => `${index + 1}. ${source.title || source.url} — ${source.url}`
  );
  return `${reply.trim()}\n\nSources:\n${lines.join("\n")}`;
}

/**
 * Removes URLs that the search tool did not return. The model is told never to
 * invent links, but this makes the guarantee deterministic.
 */
function stripUnverifiedUrls(
  reply: string,
  sources: SearchResult[]
): string {
  if (!sources.length) return reply;
  const allowed = new Set(sources.map((source) => normalizeUrlKey(source.url)));
  return reply
    .replace(/https?:\/\/[^\s)\]}>"']+/g, (url) =>
      allowed.has(normalizeUrlKey(url)) ? url : ""
    )
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function reviseAnswer(
  apiKey: string,
  message: string,
  reply: string,
  issues: string[],
  context: string,
  call: GeminiCallContext
): Promise<{ text: string | null; usage: GeminiUsage }> {
  const result = await geminiGenerate({
    apiKey,
    system: `You revise a student-facing answer. Return only the revised answer in plain text, with no preamble and no commentary about the revision. Keep every fact that was correct and fix every listed issue.`,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Student request:\n${message}\n\nStudent's uploaded material:\n${
              context || "none"
            }\n\nCurrent answer:\n${reply}\n\nIssues to fix:\n${issues
              .map((issue) => `- ${issue}`)
              .join("\n")}\n\nRewrite the answer so it fully satisfies the request.`,
          },
        ],
      },
    ],
    temperature: 0.4,
    maxOutputTokens: 2048,
    ...call,
    callType: "chat",
  });
  const revised = cleanReply(
    result.parts.map((part) => part.text ?? "").join("\n")
  );
  return { text: revised || null, usage: result.usage };
}

function historyMetrics(history: RunInput["history"]): {
  messages: number;
  chars: number;
} {
  return {
    messages: history.length,
    chars: history.reduce((total, message) => total + message.content.length, 0),
  };
}

function uploadMetrics(uploads: RunInput["uploads"]): {
  count: number;
  chars: number;
} {
  const included = uploads.slice(-3);
  return {
    count: included.length,
    chars: included.reduce(
      (total, upload) => total + Math.min(upload.content.length, 6000),
      0
    ),
  };
}

function buildMeasurementContext(
  input: RunInput,
  context: MeasurementContext | undefined,
  history: RunInput["history"],
  metrics: ExecutionMetrics
): MeasurementContext {
  return {
    executionId: context?.executionId ?? crypto.randomUUID(),
    startedAt: context?.startedAt ?? Date.now(),
    source: context?.source ?? "production",
    environment: context?.environment ?? "local",
    executionKind: context?.executionKind ?? "student_task",
    surface: context?.surface ?? "authenticated",
    scenarioId: context?.scenarioId ?? null,
    complexity: context?.complexity ?? null,
    repetition: context?.repetition ?? null,
    batchId: context?.batchId ?? null,
    retryOf: context?.retryOf ?? null,
    isWarmup: context?.isWarmup ?? false,
    requestedScope: context?.requestedScope ?? null,
    agentSkills: context?.agentSkills ?? input.agent.skills,
    agentInstructionsChars:
      context?.agentInstructionsChars ?? input.agent.instructions.length,
    messageChars: context?.messageChars ?? input.message.length,
    historyMessages: history.length,
    historyChars: historyMetrics(history).chars,
    uploadCount: metrics.uploadCount,
    uploadChars: metrics.uploadChars,
  };
}

export async function runAgentMeasured(
  input: RunInput,
  context?: MeasurementContext
): Promise<ExecutionMeasurement> {
  const startedAt = context?.startedAt ?? Date.now();
  const executionId = context?.executionId ?? crypto.randomUUID();
  const skills = input.agent.skills;

  const history = input.history.slice(-12);
  while (history.length && history[0].role === "assistant") history.shift();
  const historyUserMessages = history
    .filter((message) => message.role === "user")
    .map((message) => message.content);
  const uploads = uploadMetrics(input.uploads);

  const deckSlides = resolveDeckTarget({
    message: input.message,
    historyMessages: historyUserMessages,
  });
  const reportPlan = resolveReportRequirements({
    message: input.message,
    historyMessages: historyUserMessages,
  });
  const researchPlan = resolveResearchRequirements({ message: input.message });
  const answerPlan = resolveAnswerRequirements({
    message: input.message,
    historyMessages: historyUserMessages,
  });
  const requiredTools = detectRequiredTools(input.message, skills);

  const tools = buildTools(skills);
  const system = buildSystem(
    input.agent,
    skills,
    input.uploads,
    buildRequirementBlocks({
      message: input.message,
      skills,
      historyUserMessages,
      requiredTools,
      deckSlides,
      reportPlan,
      researchPlan,
      answerPlan,
    })
  );

  const metrics: ExecutionMetrics = {
    steps: 0,
    toolCalls: 0,
    toolErrors: 0,
    searchCalls: 0,
    searchResults: 0,
    replySource: "error_fallback",
    hitStepLimit: false,
    historyMessages: history.length,
    historyChars: historyMetrics(history).chars,
    uploadCount: uploads.count,
    uploadChars: uploads.chars,
    messageChars: input.message.length,
    agentInstructionsChars: input.agent.instructions.length,
    replyChars: 0,
    replyWords: 0,
    outputShape: null,
  };

  const effectiveContext = buildMeasurementContext(
    input,
    context ? { ...context, executionId, startedAt } : undefined,
    history,
    metrics
  );

  const contents: GeminiContent[] = [
    ...history.map((message) => ({
      role: message.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: message.content }],
    })),
    { role: "user", parts: [{ text: input.message }] },
  ];

  const artifacts: Artifact[] = [];
  const deckCounts: DeckCountResult[] = [];
  const retrievedSources: SearchResult[] = [];
  const calledTools = new Set<string>();
  const usageCalls: GeminiUsage[] = [];
  const failedCalls: GeminiFailedCall[] = [];
  let reply = "";
  let replySource: ReplySource = "error_fallback";
  let hitStepLimit = false;
  let broke = false;
  let forcedToolRetry = false;
  // After a required tool has run (deterministically or via cache reuse),
  // the next model call goes out without tool declarations so the model must
  // answer with text instead of looping on more tool calls.
  let forceTextNext = false;
  let nextCallIndex = 0;

  const recordDeckCountShape = () => {
    const lastDeck = deckCounts[deckCounts.length - 1];
    if (metrics.outputShape && lastDeck) {
      metrics.outputShape.requestedSlides = lastDeck.requested;
      metrics.outputShape.countSatisfied = lastDeck.satisfied;
    }
  };

  const sink: MeasurementSink = {
    allocate(callType) {
      return {
        executionId: effectiveContext.executionId,
        callType,
        callIndex: nextCallIndex++,
      };
    },
    addUsage(usage) {
      usageCalls.push(usage);
    },
    addFailedCall(failure) {
      failedCalls.push(failure);
    },
    addToolError() {
      metrics.toolErrors += 1;
    },
    addSearch(resultCount) {
      metrics.searchCalls += 1;
      metrics.searchResults += resultCount;
    },
  };

  const toolResultCache = new Map<string, ToolExecutionResult>();

  // A tool is "satisfied" once its result already meets the request: a file
  // artifact exists, or search has returned at least the requested number of
  // sources. Repeat calls then reuse the cached result instead of burning
  // steps and quota on duplicate executions.
  const toolSatisfied = (name: string): boolean => {
    if (name === "create_presentation") {
      return artifacts.some((artifact) => artifact.kind === "pptx");
    }
    if (name === "create_report") {
      return artifacts.some((artifact) => artifact.kind === "docx");
    }
    if (name === "web_search") {
      const distinct = new Set(
        retrievedSources.map((source) =>
          source.url.trim().toLowerCase().replace(/[.,;]+$/, "")
        )
      );
      return distinct.size >= researchPlan.targetSources;
    }
    return false;
  };

  const runTool = async (name: string, args: Record<string, unknown>) => {
    metrics.toolCalls += 1;
    const toolResult = await executeTool(
      name,
      args,
      input.apiKey,
      input.uploads,
      input.message,
      historyUserMessages,
      sink
    );
    calledTools.add(name);
    toolResultCache.set(name, toolResult);
    if (toolResult.artifact) artifacts.push(toolResult.artifact);
    if (toolResult.deckCount) deckCounts.push(toolResult.deckCount);
    if (toolResult.sources?.length) {
      toolResult.sources.forEach((source) => retrievedSources.push(source));
    }
    return toolResult;
  };

  try {
    for (let step = 0; step < 5; step++) {
      metrics.steps = step + 1;
      const call = sink.allocate("chat");
      let result;
      try {
        result = await geminiGenerate({
          apiKey: input.apiKey,
          system,
          contents,
          tools: forceTextNext ? undefined : tools,
          temperature: 0.7,
          ...call,
        });
      } catch (error) {
        const failure = getGeminiFailureFromError(error);
        if (failure) sink.addFailedCall(failure);
        throw error;
      }
      sink.addUsage(result.usage);

      const calls = result.parts.filter((part) => part.functionCall);
      if (!calls.length) {
        const missingTools = requiredTools.filter(
          (tool) => !calledTools.has(tool.name)
        );

        if (missingTools.length && !forcedToolRetry) {
          forcedToolRetry = true;
          contents.push({ role: "model", parts: result.parts });
          contents.push({
            role: "user",
            parts: [
              {
                text: `Runtime directive: this request is not complete. ${missingTools
                  .map((tool) => tool.directive)
                  .join(" ")} Create the requested output now.`,
              },
            ],
          });
          continue;
        }

        if (missingTools.length && forcedToolRetry) {
          contents.push({ role: "model", parts: result.parts });
          for (const tool of missingTools) {
            const toolResult = await runTool(
              tool.name,
              deterministicToolArgs(tool.name, input.message, deckSlides)
            );
            contents.push({
              role: "user",
              parts: [
                {
                  text: `Runtime executed ${tool.name} for you. Tool result:\n${JSON.stringify(
                    toolResult.response
                  )}\nUse this result in your reply and do not call ${tool.name} again.`,
                },
              ],
            });
          }
          forceTextNext = true;
          continue;
        }

        reply = cleanReply(
          result.parts
            .map((part) => part.text ?? "")
            .join("\n")
        );
        if (reply) replySource = "model";
        broke = true;
        break;
      }

      contents.push({ role: "model", parts: calls });

      const responses: GeminiPart[] = [];
      const reusedTools: string[] = [];
      for (const callPart of calls) {
        const functionCall = callPart.functionCall;
        if (!functionCall) continue;
        const cached = toolResultCache.get(functionCall.name);
        if (cached && toolSatisfied(functionCall.name)) {
          reusedTools.push(functionCall.name);
          responses.push({
            functionResponse: {
              name: functionCall.name,
              response: {
                ...cached.response,
                note: `${functionCall.name} already completed successfully for this request. Use the result above and reply now; do not call ${functionCall.name} again.`,
              },
            },
          });
          continue;
        }
        const toolResult = await runTool(
          functionCall.name,
          functionCall.args ?? {}
        );
        responses.push({
          functionResponse: {
            name: functionCall.name,
            response: toolResult.response,
          },
        });
      }
      contents.push({ role: "user", parts: responses });
      if (reusedTools.length) {
        forceTextNext = true;
        contents.push({
          role: "user",
          parts: [
            {
              text: `Runtime directive: ${reusedTools.join(
                ", "
              )} already completed for this request (see the tool result above). Do not call any tool again. Reply to the student now using that result.`,
            },
          ],
        });
      }
    }

    if (!broke) hitStepLimit = true;

    if (!reply) {
      if (artifacts.length) {
        const titles = artifacts.map((artifact) => {
          switch (artifact.kind) {
            case "pptx":
              return artifact.deck.title;
            case "docx":
              return artifact.report.title;
          }
        });
        reply = `Done — "${titles.join('", "')}" is ready. Download it below.`;
        replySource = "artifact_fallback";
      } else if (retrievedSources.length) {
        // Search succeeded but the model never produced a final answer.
        // Deliver the real sources instead of a generic failure; the
        // post-processing below appends the deterministic Sources list.
        reply = "Here are the real sources I found for your request:";
        replySource = "error_fallback";
      } else {
        reply = "I could not complete that request. Please try again.";
        replySource = "error_fallback";
      }
    }

    // Text-only answers get one revision pass when they miss explicit
    // format/length requirements from the student, or when a research
    // synthesis is too thin for the number of sources requested.
    if (replySource === "model" && !artifacts.length) {
      let revisionIssues: string[] | null = null;
      if (skills.includes("chat") && hasAnswerRequirements(answerPlan)) {
        const check = checkAnswer(reply, answerPlan);
        if (!check.satisfied) revisionIssues = check.issues;
      }
      if (
        revisionIssues === null &&
        skills.includes("web") &&
        researchPlan.explicitSources
      ) {
        const floorWords = researchPlan.targetSources * 50;
        if (countWords(reply) < floorWords) {
          revisionIssues = [
            `Expected a fuller synthesis of ${researchPlan.targetSources} sources (at least ${floorWords} words). Cover what each source says and how they agree or differ.`,
          ];
        }
      }
      if (revisionIssues) {
        try {
          const revised = await reviseAnswer(
            input.apiKey,
            input.message,
            reply,
            revisionIssues,
            uploadsContext(input.uploads),
            sink.allocate("chat")
          );
          sink.addUsage(revised.usage);
          if (revised.text) reply = revised.text;
        } catch (error) {
          const failure = getGeminiFailureFromError(error);
          if (failure) sink.addFailedCall(failure);
          const usage = getGeminiUsageFromError(error);
          if (usage) sink.addUsage(usage);
        }
      }
    }

    // Research answers get a deterministic Sources list built from the URLs
    // that search actually returned. No URL is ever invented here.
    if (skills.includes("web") && retrievedSources.length) {
      reply = stripUnverifiedUrls(reply, retrievedSources);
      reply = appendSourceList(
        reply,
        retrievedSources,
        researchPlan.targetSources
      );
    }

    const shortfalls = deckCounts.filter((deck) => !deck.satisfied);
    if (shortfalls.length) {
      const notes = shortfalls.map(
        ({ requested, actual }) =>
          `the deck has ${actual} slide${actual === 1 ? "" : "s"}; you asked for ${requested}.`
      );
      reply = `${reply}\n\nNote: ${notes.join(" ")}`;
    }
  } catch (error) {
    metrics.outputShape = outputShapeFromArtifacts(artifacts);
    if (metrics.outputShape) metrics.outputShape.skills = skills;
    recordDeckCountShape();
    metrics.replyChars = 0;
    metrics.replyWords = 0;
    metrics.replySource = "error_fallback";
    metrics.hitStepLimit = hitStepLimit;
    return {
      executionId: effectiveContext.executionId,
      ok: false,
      taskSuccess: false,
      reply: null,
      artifacts,
      usage: aggregateUsage(usageCalls),
      failedCalls,
      error,
      durationMs: Date.now() - startedAt,
      metrics,
    };
  }

  metrics.outputShape = outputShapeFromArtifacts(artifacts, reply);
  if (metrics.outputShape) metrics.outputShape.skills = skills;
  recordDeckCountShape();
  metrics.replyChars = reply.length;
  metrics.replyWords = countWords(reply);
  metrics.replySource = replySource;
  metrics.hitStepLimit = hitStepLimit;

  return {
    executionId: effectiveContext.executionId,
    ok: true,
    taskSuccess: deriveTaskSuccess(true, replySource, artifacts),
    reply,
    artifacts,
    usage: aggregateUsage(usageCalls),
    failedCalls,
    error: null,
    durationMs: Date.now() - startedAt,
    metrics,
  };
}

export async function runAgent(input: RunInput): Promise<RunOutput> {
  const measurement = await runAgentMeasured(input);
  if (!measurement.ok || measurement.reply === null) {
    throw measurement.error instanceof Error
      ? measurement.error
      : new Error("The agent failed to respond.");
  }
  return {
    reply: measurement.reply,
    artifacts: measurement.artifacts,
    usage: measurement.usage,
  };
}
