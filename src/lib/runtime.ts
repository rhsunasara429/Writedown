import { GeminiContent, GeminiPart, GeminiTool, geminiGenerate } from "./gemini";
import { Agent, Artifact, Skill } from "./types";
import { designDeck, designReport } from "./design";
import { webSearch } from "./search";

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

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  apiKey: string,
  uploads: RunInput["uploads"]
): Promise<{ response: Record<string, unknown>; artifact?: Artifact }> {
  const topic = typeof args.topic === "string" ? args.topic.trim() : "";
  const requirements = typeof args.requirements === "string" ? args.requirements.trim() : "";
  const context = uploadsContext(uploads);

  if (name === "create_presentation") {
    if (!topic) return { response: { error: "A topic is required." } };
    const deck = await designDeck(apiKey, topic, requirements, context);
    return {
      response: {
        status: "created",
        title: deck.title,
        slide_count: deck.slides.length,
        note: "The .pptx file is ready for the student to download.",
      },
      artifact: { kind: "pptx", deck },
    };
  }

  if (name === "create_report") {
    if (!topic) return { response: { error: "A topic is required." } };
    const report = await designReport(apiKey, topic, requirements, context);
    return {
      response: {
        status: "created",
        title: report.title,
        section_count: report.sections.length,
        note: "The .docx file is ready for the student to download.",
      },
      artifact: { kind: "docx", report },
    };
  }

  if (name === "web_search") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    if (!query) return { response: { error: "A query is required." } };
    const results = await webSearch(query);
    return {
      response: {
        results,
        note: results.length
          ? "Summarize these results for the student and mention the sources."
          : "No results found; tell the student the search was unavailable.",
      },
    };
  }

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

export async function runAgent(input: RunInput): Promise<RunOutput> {
  const skills = input.agent.skills;
  const tools = buildTools(skills);
  const system = buildSystem(input.agent, skills, input.uploads);

  const history = input.history.slice(-12);
  while (history.length && history[0].role === "assistant") history.shift();

  const contents: GeminiContent[] = [
    ...history.map((message) => ({
      role: message.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: message.content }],
    })),
    { role: "user", parts: [{ text: input.message }] },
  ];

  const artifacts: Artifact[] = [];
  let reply = "";

  for (let step = 0; step < 5; step++) {
    const parts = await geminiGenerate({
      apiKey: input.apiKey,
      system,
      contents,
      tools,
      temperature: 0.7,
    });

    const calls = parts.filter((part) => part.functionCall);
    if (!calls.length) {
      reply = cleanReply(
        parts
          .map((part) => part.text ?? "")
          .join("\n")
      );
      break;
    }

    contents.push({ role: "model", parts: calls });

    const responses: GeminiPart[] = [];
    for (const call of calls) {
      const functionCall = call.functionCall;
      if (!functionCall) continue;
      try {
        const result = await executeTool(
          functionCall.name,
          functionCall.args ?? {},
          input.apiKey,
          input.uploads
        );
        if (result.artifact) artifacts.push(result.artifact);
        responses.push({
          functionResponse: { name: functionCall.name, response: result.response },
        });
      } catch (error) {
        responses.push({
          functionResponse: {
            name: functionCall.name,
            response: { error: error instanceof Error ? error.message : "Tool failed." },
          },
        });
      }
    }
    contents.push({ role: "user", parts: responses });
  }

  if (!reply) {
    if (artifacts.length) {
      const titles = artifacts.map((artifact) => {
        if (artifact.kind === "pptx") return artifact.deck.title;
        if (artifact.kind === "docx") return artifact.report.title;
        if (artifact.kind === "flashcards") return artifact.flashcards.title;
        if (artifact.kind === "quiz") return artifact.quiz.title;
        return artifact.studyGuide.title;
      });
      reply = `Done — "${titles.join('", "')}" is ready. Download it below.`;
    } else {
      reply = "I could not complete that request. Please try again.";
    }
  }

  return { reply, artifacts };
}
