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
import { webSearch } from "./search";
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
          "Specific requirements: audience, slide count, style, content to include. Empty string if none.",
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
          "Specific requirements: length, format, sections to include, tone. Empty string if none.",
      },
    },
    required: ["topic"],
  },
};

const SEARCH_TOOL = {
  name: "web_search",
  description: "Search the web for current information. Use for recent facts, statistics, or sources.",
  parameters: {
    type: "OBJECT",
    properties: {
      query: { type: "STRING", description: "The search query" },
    },
    required: ["query"],
  },
};

function buildTools(skills: Skill[]): GeminiTool[] | undefined {
  const declarations = [];
  if (skills.includes("ppt")) declarations.push(PRESENTATION_TOOL);
  if (skills.includes("report")) declarations.push(REPORT_TOOL);
  if (skills.includes("web")) declarations.push(SEARCH_TOOL);
  return declarations.length ? [{ functionDeclarations: declarations }] : undefined;
}

function uploadsContext(uploads: { filename: string; content: string }[]): string {
  return uploads
    .slice(-3)
    .map((upload) => `--- ${upload.filename} ---\n${upload.content.slice(0, 6000)}`)
    .join("\n\n");
}

function buildSystem(agent: Agent, skills: Skill[], uploads: RunInput["uploads"]): string {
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
    `Available tools: ${toolNames.length ? toolNames.join(", ") : "none"}. Only call a tool when the request clearly matches it.`
  );
  lines.push(`Rules:
- Use create_presentation for slides/PPT/presentation requests.
- Use create_report for reports, essays, or written assignments.
- Use web_search when current information is needed, and mention sources briefly.
- After a file is created, tell the student it is ready to download in one short sentence.
- Keep replies concise, clear, and student-friendly. Never invent file links.`);
  return lines.filter(Boolean).join("\n\n");
}

interface ToolExecutionResult {
  response: Record<string, unknown>;
  artifact?: Artifact;
}

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  apiKey: string,
  uploads: RunInput["uploads"],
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
      const { deck, usage } = await designDeck(
        apiKey,
        topic,
        requirements,
        context,
        sink.allocate("deck_design")
      );
      sink.addUsage(usage);
      return {
        response: {
          status: "created",
          title: deck.title,
          slide_count: deck.slides.length,
          note: "The .pptx file is ready for the student to download.",
        },
        artifact: { kind: "pptx", deck },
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
      const { report, usage } = await designReport(
        apiKey,
        topic,
        requirements,
        context,
        sink.allocate("report_design")
      );
      sink.addUsage(usage);
      return {
        response: {
          status: "created",
          title: report.title,
          section_count: report.sections.length,
          note: "The .docx file is ready for the student to download.",
        },
        artifact: { kind: "docx", report },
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
    const results = await webSearch(query);
    sink.addSearch(results.length);
    return {
      response: {
        results,
        note: results.length
          ? "Summarize these results for the student and mention the sources."
          : "No results found; tell the student the search was unavailable.",
      },
    };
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
  const tools = buildTools(skills);
  const system = buildSystem(input.agent, skills, input.uploads);

  const history = input.history.slice(-12);
  while (history.length && history[0].role === "assistant") history.shift();
  const uploads = uploadMetrics(input.uploads);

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
  const usageCalls: GeminiUsage[] = [];
  const failedCalls: GeminiFailedCall[] = [];
  let reply = "";
  let replySource: ReplySource = "error_fallback";
  let hitStepLimit = false;
  let broke = false;
  let nextCallIndex = 0;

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
          tools,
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
      for (const callPart of calls) {
        const functionCall = callPart.functionCall;
        if (!functionCall) continue;
        metrics.toolCalls += 1;
        const toolResult = await executeTool(
          functionCall.name,
          functionCall.args ?? {},
          input.apiKey,
          input.uploads,
          sink
        );
        if (toolResult.artifact) artifacts.push(toolResult.artifact);
        responses.push({
          functionResponse: {
            name: functionCall.name,
            response: toolResult.response,
          },
        });
      }
      contents.push({ role: "user", parts: responses });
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
      } else {
        reply = "I could not complete that request. Please try again.";
        replySource = "error_fallback";
      }
    }
  } catch (error) {
    metrics.outputShape = outputShapeFromArtifacts(artifacts);
    if (metrics.outputShape) metrics.outputShape.skills = skills;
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
