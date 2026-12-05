import {
  GeminiCallContext,
  geminiGenerate,
  getGeminiFailureFromError,
  getGeminiUsageFromError,
  parseJsonLoose,
  withGeminiUsage,
} from "./gemini";
import {
  AgentSpec,
  GeminiFailedCall,
  GeminiUsage,
  agentSpecSchema,
} from "./types";

const FACTORY_PROMPT = `You design AI agents for college students. The student will describe the agent they want. Turn that description into a complete agent specification.

Return ONLY valid JSON:
{
  "name": "2-3 word agent name",
  "emoji": "one emoji that fits",
  "tagline": "one short line describing what it does",
  "instructions": "detailed instructions written in second person, 120-200 words, covering role, tone, how to handle requests, output preferences, and constraints",
  "skills": ["chat"],
  "theme": "midnight or light or sunset"
}

Skill options (choose only what fits):
- "ppt": creates downloadable PowerPoint decks
- "report": writes downloadable Word reports
- "web": searches the web for current information
- "chat": answers questions and explains concepts

Rules:
- Always include "chat" unless the agent only generates files.
- If the student mentions PPT, slides, or presentations, include "ppt".
- If they mention reports, assignments, or write-ups, include "report".
- If they need current information or research, include "web".
- The instructions must make the agent behave like a focused, useful study assistant.`;

export interface AgentDesignResult {
  spec: AgentSpec;
  usage: GeminiUsage;
}

export interface AgentDesignMeasurement {
  ok: boolean;
  spec: AgentSpec | null;
  usage: GeminiUsage | null;
  failedCalls: GeminiFailedCall[];
  error: unknown;
  durationMs: number;
  outputValid: boolean | null;
}

export async function designAgent(
  apiKey: string,
  description: string,
  call?: GeminiCallContext
): Promise<AgentDesignResult> {
  const { parts, usage } = await geminiGenerate({
    apiKey,
    system: FACTORY_PROMPT,
    contents: [{ role: "user", parts: [{ text: description }] }],
    json: true,
    temperature: 0.7,
    executionId: call?.executionId,
    callType: "agent_design",
    callIndex: call?.callIndex,
  });
  try {
    const text = parts.map((part) => part.text ?? "").join("");
    const parsed = agentSpecSchema.safeParse(parseJsonLoose(text));
    if (!parsed.success) {
      throw new Error(
        "The agent designer returned an invalid spec. Try describing it a bit more clearly."
      );
    }
    usage.outputValid = true;
    return {
      spec: { ...parsed.data, emoji: parsed.data.emoji || "\u{1F916}" },
      usage,
    };
  } catch (error) {
    usage.outputValid = false;
    throw withGeminiUsage(
      error instanceof Error ? error : new Error(String(error)),
      usage
    );
  }
}

/**
 * Measurement wrapper for agent creation. Agent creation remains free; this
 * only exposes the call outcome and usage so the route can record it.
 */
export async function designAgentMeasured(
  apiKey: string,
  description: string,
  call?: GeminiCallContext
): Promise<AgentDesignMeasurement> {
  const startedAt = Date.now();
  try {
    const result = await designAgent(apiKey, description, call);
    return {
      ok: true,
      spec: result.spec,
      usage: result.usage,
      failedCalls: [],
      error: null,
      durationMs: Date.now() - startedAt,
      outputValid: true,
    };
  } catch (error) {
    const failure = getGeminiFailureFromError(error);
    // Only successful API calls with invalid output attach usage here. Failed
    // Gemini calls keep their usage on the failed-call record to avoid double
    // counting when the execution rows are written.
    const usage = getGeminiUsageFromError(error) ?? null;
    return {
      ok: false,
      spec: null,
      usage,
      failedCalls: failure ? [failure] : [],
      error,
      durationMs: Date.now() - startedAt,
      outputValid: usage ? false : null,
    };
  }
}
