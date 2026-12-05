import { afterEach, describe, expect, it, vi } from "vitest";
import { designAgent, designAgentMeasured } from "./agent-factory";
import { GeminiRequestError, getGeminiUsageFromError } from "./gemini";

const MODEL_COUNT = 7;

const spec = {
  name: "Note Coach",
  emoji: "🧠",
  tagline: "Turns notes into quizzes",
  instructions:
    "You are a patient study coach. Explain concepts clearly, use examples, and quiz the student after each topic.",
  skills: ["chat"],
  theme: "midnight",
};

const usageMetadata = {
  promptTokenCount: 80,
  candidatesTokenCount: 40,
  totalTokenCount: 120,
  cachedContentTokenCount: 10,
};

function geminiResponse(
  text: string,
  metadata: Record<string, number> | null = usageMetadata
): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
      ...(metadata ? { usageMetadata: metadata } : {}),
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("agent factory usage", () => {
  it("returns agent-design usage on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(spec)))
    );

    const result = await designAgent("test-key", "Make a note coach", {
      executionId: "exec-agent",
      callIndex: 0,
    });

    expect(result.spec.name).toBe("Note Coach");
    expect(result.usage).toMatchObject({
      model: "gemini-3.5-flash-lite",
      promptTokens: 80,
      candidatesTokens: 40,
      totalTokens: 120,
      callType: "agent_design",
      callIndex: 0,
      executionId: "exec-agent",
      outputValid: true,
    });
  });

  it("keeps usage when the agent spec fails validation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify({ name: "" })))
    );

    const error = await designAgent("test-key", "Make a note coach").catch(
      (cause: unknown) => cause
    );

    expect(error).toBeInstanceOf(Error);
    expect(getGeminiUsageFromError(error)).toMatchObject({
      totalTokens: 120,
      outputValid: false,
      callType: "agent_design",
    });
  });

  it("records failed agent-design calls separately from successful calls", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("busy", { status: 503 }))
    );

    const result = await designAgentMeasured(
      "test-key",
      "Make a note coach",
      { executionId: "exec-fail", callIndex: 2 }
    );

    expect(result.ok).toBe(false);
    expect(result.spec).toBeNull();
    expect(result.usage).toBeNull();
    expect(result.failedCalls).toHaveLength(1);
    expect(result.failedCalls[0]).toMatchObject({
      callIndex: 2,
      callType: "agent_design",
      errorCategory: "unavailable",
      httpStatus: 503,
    });
    expect(result.failedCalls[0].attempts).toHaveLength(MODEL_COUNT);
    expect(result.error).toBeInstanceOf(GeminiRequestError);
  });

  it("returns a successful measured result for a valid spec", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(spec)))
    );

    const result = await designAgentMeasured(
      "test-key",
      "Make a note coach",
      { executionId: "exec-ok", callIndex: 0 }
    );

    expect(result.ok).toBe(true);
    expect(result.spec?.name).toBe("Note Coach");
    expect(result.usage?.totalTokens).toBe(120);
    expect(result.failedCalls).toHaveLength(0);
    expect(result.outputValid).toBe(true);
  });
});
