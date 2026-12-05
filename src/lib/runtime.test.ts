import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckSpec, GeminiUsage, ReportSpec } from "./types";

vi.mock("./design", () => ({
  designDeck: vi.fn(),
  designReport: vi.fn(),
}));

vi.mock("./search", () => ({
  webSearch: vi.fn(async () => []),
}));

import { designDeck, designReport } from "./design";
import { GeminiRequestError, withGeminiUsage } from "./gemini";
import { runAgent, runAgentMeasured } from "./runtime";
import type { RunInput } from "./runtime";

const FIRST_MODEL = "gemini-3.5-flash-lite";
const SECOND_MODEL = "gemini-3.1-flash-lite";

const agent: RunInput["agent"] = {
  id: "agent-1",
  name: "Tutor",
  emoji: "🤖",
  tagline: "A helpful tutor",
  instructions: "Explain concepts clearly.",
  skills: ["chat", "ppt", "report", "web"],
  theme: "midnight",
  createdAt: 0,
};

const deckFixture: DeckSpec = {
  title: "Solar Deck",
  slides: [{ layout: "bullets", title: "Why solar", bullets: ["Clean", "Cheap"] }],
};

const reportFixture: ReportSpec = {
  title: "Solar Report",
  sections: [{ heading: "Introduction", paragraphs: ["Solar is growing."] }],
};

const designDeckMock = vi.mocked(designDeck);
const designReportMock = vi.mocked(designReport);

function runInput(message = "Hello"): RunInput {
  return {
    apiKey: "test-key",
    agent,
    history: [],
    uploads: [],
    message,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function textResponse(
  text: string,
  usageMetadata?: Record<string, number>
): Response {
  return jsonResponse({
    candidates: [{ content: { parts: [{ text }] } }],
    ...(usageMetadata ? { usageMetadata } : {}),
  });
}

function functionCallResponse(
  name: string,
  args: Record<string, unknown>,
  usageMetadata: Record<string, number>
): Response {
  return jsonResponse({
    candidates: [{ content: { parts: [{ functionCall: { name, args } }] } }],
    usageMetadata,
  });
}

const chatOneUsage = {
  promptTokenCount: 10,
  candidatesTokenCount: 5,
  totalTokenCount: 15,
  cachedContentTokenCount: 0,
};

const chatTwoUsage = {
  promptTokenCount: 20,
  candidatesTokenCount: 10,
  totalTokenCount: 30,
  cachedContentTokenCount: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  designDeckMock.mockReset();
  designReportMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("runAgent usage aggregation", () => {
  it("returns usage for a single Gemini call", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(textResponse("Hello!", chatOneUsage))
    );

    const result = await runAgent(runInput());

    expect(result.reply).toBe("Hello!");
    expect(result.usage.calls).toHaveLength(1);
    expect(result.usage.totalPromptTokens).toBe(10);
    expect(result.usage.totalCandidatesTokens).toBe(5);
    expect(result.usage.totalTokens).toBe(15);
    expect(result.usage.usageComplete).toBe(true);
    expect(result.usage.callsWithUsage).toBe(1);
    expect(result.usage.callsWithoutUsage).toBe(0);
    expect(result.usage.modelBreakdown[FIRST_MODEL]).toEqual({
      calls: 1,
      tokens: 15,
    });
  });

  it("aggregates usage across multiple Gemini calls", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(textResponse("Here is what I found.", chatTwoUsage))
    );

    const result = await runAgent(runInput("Search for solar news"));

    expect(result.usage.calls).toHaveLength(2);
    expect(result.usage.totalPromptTokens).toBe(30);
    expect(result.usage.totalCandidatesTokens).toBe(15);
    expect(result.usage.totalTokens).toBe(45);
    expect(result.usage.usageComplete).toBe(true);
    expect(result.usage.modelBreakdown[FIRST_MODEL]).toEqual({
      calls: 2,
      tokens: 45,
    });
  });

  it("includes PPT design usage in the execution total", async () => {
    const deckUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 300,
      candidatesTokens: 200,
      totalTokens: 500,
      cachedTokens: 100,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designDeckMock.mockResolvedValue({ deck: deckFixture, usage: deckUsage });
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Solar power" },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("Your deck is ready to download.", chatTwoUsage)
        )
    );

    const result = await runAgent(runInput("Make a deck about solar power"));

    expect(result.artifacts).toHaveLength(1);
    expect(result.artifacts[0].kind).toBe("pptx");
    expect(result.usage.calls).toHaveLength(3);
    expect(result.usage.calls[1]).toEqual(deckUsage);
    expect(result.usage.totalPromptTokens).toBe(330);
    expect(result.usage.totalCandidatesTokens).toBe(215);
    expect(result.usage.totalTokens).toBe(545);
    expect(result.usage.totalCachedTokens).toBe(100);
    expect(result.usage.usageComplete).toBe(true);
    expect(result.usage.callsWithUsage).toBe(3);
    expect(result.usage.callsWithoutUsage).toBe(0);
    expect(result.usage.modelBreakdown["gemini-3.8-flash"]).toEqual({
      calls: 1,
      tokens: 500,
    });
    expect(result.usage.modelBreakdown[FIRST_MODEL]).toEqual({
      calls: 2,
      tokens: 45,
    });
  });

  it("includes report design usage in the execution total", async () => {
    const reportUsage: GeminiUsage = {
      model: "gemini-3.7-flash",
      promptTokens: 250,
      candidatesTokens: 150,
      totalTokens: 400,
      cachedTokens: 50,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designReportMock.mockResolvedValue({
      report: reportFixture,
      usage: reportUsage,
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_report",
            { topic: "Solar power" },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("Your report is ready to download.", chatTwoUsage)
        )
    );

    const result = await runAgent(runInput("Write a report about solar power"));

    expect(result.artifacts).toHaveLength(1);
    expect(result.artifacts[0].kind).toBe("docx");
    expect(result.usage.calls).toHaveLength(3);
    expect(result.usage.calls[1]).toEqual(reportUsage);
    expect(result.usage.totalPromptTokens).toBe(280);
    expect(result.usage.totalCandidatesTokens).toBe(165);
    expect(result.usage.totalTokens).toBe(445);
    expect(result.usage.totalCachedTokens).toBe(50);
    expect(result.usage.usageComplete).toBe(true);
    expect(result.usage.callsWithUsage).toBe(3);
    expect(result.usage.callsWithoutUsage).toBe(0);
    expect(result.usage.modelBreakdown["gemini-3.7-flash"]).toEqual({
      calls: 1,
      tokens: 400,
    });
  });

  it("records fallback attempts without counting failed models", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(new Response("busy", { status: 503 }))
        .mockResolvedValueOnce(
          textResponse("Recovered.", {
            promptTokenCount: 5,
            candidatesTokenCount: 2,
            totalTokenCount: 7,
          })
        )
    );

    const result = await runAgent(runInput());

    expect(result.usage.calls).toHaveLength(1);
    expect(result.usage.calls[0].model).toBe(SECOND_MODEL);
    expect(result.usage.calls[0].fallbackAttempts).toEqual([
      `${FIRST_MODEL}: 503`,
    ]);
    expect(result.usage.totalTokens).toBe(7);
    expect(result.usage.usageComplete).toBe(true);
  });

  it("marks aggregate usage unavailable when metadata is missing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(textResponse("No usage")));

    const result = await runAgent(runInput());

    expect(result.usage.calls).toHaveLength(1);
    expect(result.usage.totalPromptTokens).toBeNull();
    expect(result.usage.totalCandidatesTokens).toBeNull();
    expect(result.usage.totalTokens).toBeNull();
    expect(result.usage.totalCachedTokens).toBeNull();
    expect(result.usage.usageComplete).toBe(false);
    expect(result.usage.callsWithUsage).toBe(0);
    expect(result.usage.callsWithoutUsage).toBe(1);
    expect(result.usage.modelBreakdown[FIRST_MODEL]).toEqual({
      calls: 1,
      tokens: null,
    });
  });

  it("keeps reported zero totals as complete", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        textResponse("Zero usage", {
          promptTokenCount: 0,
          candidatesTokenCount: 0,
          totalTokenCount: 0,
          cachedContentTokenCount: 0,
        })
      )
    );

    const result = await runAgent(runInput());

    expect(result.usage.totalPromptTokens).toBe(0);
    expect(result.usage.totalCandidatesTokens).toBe(0);
    expect(result.usage.totalTokens).toBe(0);
    expect(result.usage.totalCachedTokens).toBe(0);
    expect(result.usage.usageComplete).toBe(true);
    expect(result.usage.callsWithUsage).toBe(1);
    expect(result.usage.callsWithoutUsage).toBe(0);
  });

  it("marks totals unavailable when any call lacks usage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(textResponse("Here is what I found."))
    );

    const result = await runAgent(runInput("Search for solar news"));

    expect(result.usage.calls).toHaveLength(2);
    expect(result.usage.totalPromptTokens).toBeNull();
    expect(result.usage.totalCandidatesTokens).toBeNull();
    expect(result.usage.totalTokens).toBeNull();
    expect(result.usage.totalCachedTokens).toBeNull();
    expect(result.usage.usageComplete).toBe(false);
    expect(result.usage.callsWithUsage).toBe(1);
    expect(result.usage.callsWithoutUsage).toBe(1);
    expect(result.usage.modelBreakdown[FIRST_MODEL]).toEqual({
      calls: 2,
      tokens: null,
    });
  });

  it("does not report usage when Gemini fails completely", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(runAgent(runInput())).rejects.toThrow(
      "Writedown AI is busy right now. Please try again in a minute."
    );

    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(designDeckMock).not.toHaveBeenCalled();
    expect(designReportMock).not.toHaveBeenCalled();
  });

  it("keeps usage from a design call whose output was invalid", async () => {
    const failedUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 40,
      candidatesTokens: 10,
      totalTokens: 50,
      cachedTokens: null,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designDeckMock.mockRejectedValue(
      withGeminiUsage(
        new Error("The deck designer returned an invalid outline."),
        failedUsage
      )
    );
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Solar power" },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("I could not create the deck.", chatTwoUsage)
        )
    );

    const result = await runAgent(runInput("Make a deck about solar power"));

    expect(result.artifacts).toHaveLength(0);
    expect(result.usage.calls).toHaveLength(3);
    expect(result.usage.calls[1]).toEqual(failedUsage);
    expect(result.usage.totalTokens).toBe(95);
    expect(result.usage.usageComplete).toBe(true);
    expect(result.usage.callsWithUsage).toBe(3);
  });
});

describe("runAgentMeasured", () => {
  it("preserves usage from successful steps when a later step fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValue(new Response("busy", { status: 503 }))
    );

    const measurement = await runAgentMeasured(runInput("Search for solar"));

    expect(measurement.ok).toBe(false);
    expect(measurement.taskSuccess).toBe(false);
    expect(measurement.reply).toBeNull();
    expect(measurement.usage.calls).toHaveLength(1);
    expect(measurement.usage.totalTokens).toBe(15);
    expect(measurement.failedCalls).toHaveLength(1);
    expect(measurement.failedCalls[0]).toMatchObject({
      callType: "chat",
      errorCategory: "unavailable",
      httpStatus: 503,
    });
    expect(measurement.failedCalls[0].attempts).toHaveLength(7);
    expect(measurement.metrics.steps).toBe(2);
    expect(measurement.metrics.toolCalls).toBe(1);
    expect(measurement.executionId).toBeTruthy();
  });

  it("records a failed design call separately instead of swallowing it", async () => {
    const designFailure = new GeminiRequestError(
      "Writedown AI is busy right now. Please try again in a minute.",
      [
        {
          model: FIRST_MODEL,
          error: `${FIRST_MODEL}: 503`,
          errorCategory: "unavailable",
          httpStatus: 503,
          durationMs: 4,
        },
      ],
      {
        errorCategory: "unavailable",
        durationMs: 4,
        callType: "deck_design",
        callIndex: 1,
        executionId: "exec-design",
      }
    );
    designDeckMock.mockRejectedValue(designFailure);
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Solar power" },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("I could not build the deck.", chatTwoUsage)
        )
    );

    const measurement = await runAgentMeasured(
      runInput("Make a deck about solar power"),
      {
        executionId: "exec-design",
        startedAt: Date.now(),
        source: "controlled_test",
        environment: "test",
        executionKind: "student_task",
        surface: "internal_test",
        agentSkills: agent.skills,
        agentInstructionsChars: agent.instructions.length,
        messageChars: 24,
      }
    );

    expect(measurement.ok).toBe(true);
    expect(measurement.reply).toBe("I could not build the deck.");
    expect(measurement.artifacts).toHaveLength(0);
    expect(measurement.usage.calls).toHaveLength(2);
    expect(measurement.usage.totalTokens).toBe(45);
    expect(measurement.failedCalls).toHaveLength(1);
    expect(measurement.failedCalls[0]).toMatchObject({
      callIndex: 1,
      callType: "deck_design",
      errorCategory: "unavailable",
      httpStatus: 503,
    });
    expect(measurement.metrics.toolCalls).toBe(1);
    expect(measurement.metrics.toolErrors).toBe(1);
    expect(measurement.metrics.outputShape?.skills).toEqual(agent.skills);
  });

  it("keeps invalid design output usage and marks the call invalid", async () => {
    const invalidUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 40,
      candidatesTokens: 10,
      totalTokens: 50,
      cachedTokens: null,
      usageAvailable: true,
      fallbackAttempts: [],
      callType: "deck_design",
      callIndex: 1,
      outputValid: false,
    };
    designDeckMock.mockRejectedValue(
      withGeminiUsage(
        new Error("The deck designer returned an invalid outline."),
        invalidUsage
      )
    );
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Solar power" },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("I could not create the deck.", chatTwoUsage)
        )
    );

    const measurement = await runAgentMeasured(
      runInput("Make a deck about solar power")
    );

    expect(measurement.ok).toBe(true);
    expect(measurement.failedCalls).toHaveLength(0);
    expect(measurement.usage.calls).toHaveLength(3);
    expect(measurement.usage.calls[1]).toMatchObject({
      callType: "deck_design",
      callIndex: 1,
      outputValid: false,
      totalTokens: 50,
    });
    expect(measurement.metrics.toolErrors).toBe(1);
    expect(measurement.metrics.outputShape).toMatchObject({
      replyWords: 6,
      skills: agent.skills,
    });
  });
});
