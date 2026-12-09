import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckSpec, GeminiUsage, ReportSpec } from "./types";

vi.mock("./design", () => ({
  designDeck: vi.fn(),
  designReport: vi.fn(),
}));

vi.mock("./search", () => ({
  webSearch: vi.fn(async () => []),
  searchWeb: vi.fn(async () => ({
    results: [],
    summary: "",
    provider: "duckduckgo",
    usage: null,
    failedCall: null,
  })),
}));

import { designDeck, designReport } from "./design";
import { GeminiRequestError, withGeminiUsage } from "./gemini";
import { runAgent, runAgentMeasured } from "./runtime";
import type { RunInput } from "./runtime";
import { searchWeb } from "./search";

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

function deckWithSlides(count: number): DeckSpec {
  return {
    title: "Solar Deck",
    slides: Array.from({ length: count }, (_, index) => ({
      layout: "bullets" as const,
      title: `Slide ${index + 1}`,
      bullets: ["Clean", "Cheap"],
    })),
  };
}

const reportFixture: ReportSpec = {
  title: "Solar Report",
  sections: [{ heading: "Introduction", paragraphs: ["Solar is growing."] }],
};

const designDeckMock = vi.mocked(designDeck);
const designReportMock = vi.mocked(designReport);
const searchWebMock = vi.mocked(searchWeb);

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
  searchWebMock.mockReset();
  searchWebMock.mockResolvedValue({
    results: [],
    summary: "",
    provider: "duckduckgo",
    usage: null,
    failedCall: null,
  });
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
    designDeckMock.mockResolvedValue({
      deck: deckFixture,
      usages: [deckUsage],
      failedCalls: [],
      requestedSlides: 2,
      countSatisfied: true,
    });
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

  it("derives the deck length from the student message and aggregates repair usage", async () => {
    const deckUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 300,
      candidatesTokens: 200,
      totalTokens: 500,
      cachedTokens: 100,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    const repairUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 120,
      candidatesTokens: 80,
      totalTokens: 200,
      cachedTokens: null,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designDeckMock.mockResolvedValue({
      deck: deckWithSlides(7),
      usages: [deckUsage, repairUsage],
      failedCalls: [],
      requestedSlides: 8,
      countSatisfied: true,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Solar power", slide_count: 12 },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("Your 8-slide deck is ready.", chatTwoUsage)
        )
    );

    const result = await runAgent(
      runInput("Make a ppt for 8 slides about solar power")
    );

    expect(designDeckMock).toHaveBeenCalledWith(
      "test-key",
      "Solar power",
      "",
      "",
      expect.objectContaining({ targetSlides: 8 })
    );
    expect(result.artifacts).toHaveLength(1);
    expect(result.usage.calls).toHaveLength(4);
    expect(result.usage.totalTokens).toBe(745);
    expect(result.reply).toBe("Your 8-slide deck is ready.");
  });

  it("uses the tool slide_count when the message has no number", async () => {
    const deckUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 300,
      candidatesTokens: 200,
      totalTokens: 500,
      cachedTokens: 100,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designDeckMock.mockResolvedValue({
      deck: deckWithSlides(5),
      usages: [deckUsage],
      failedCalls: [],
      requestedSlides: 6,
      countSatisfied: true,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Solar power", slide_count: 6 },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          textResponse("Your 6-slide deck is ready.", chatTwoUsage)
        )
    );

    await runAgent(runInput("Make a deck about solar power"));

    expect(designDeckMock).toHaveBeenCalledWith(
      "test-key",
      "Solar power",
      "",
      "",
      expect.objectContaining({ targetSlides: 6 })
    );
  });

  it("reuses a slide count the student set earlier in the conversation", async () => {
    const deckUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 300,
      candidatesTokens: 200,
      totalTokens: 500,
      cachedTokens: 100,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designDeckMock.mockResolvedValue({
      deck: deckWithSlides(7),
      usages: [deckUsage],
      failedCalls: [],
      requestedSlides: 8,
      countSatisfied: true,
    });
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
          textResponse("Your 8-slide deck is ready.", chatTwoUsage)
        )
    );

    const input = runInput("Now generate it");
    input.history = [
      { role: "user", content: "Make a ppt for 8 slides about solar power" },
      { role: "assistant", content: "Sure, on it." },
    ];

    await runAgent(input);

    expect(designDeckMock).toHaveBeenCalledWith(
      "test-key",
      "Solar power",
      "",
      "",
      expect.objectContaining({ targetSlides: 8 })
    );
  });

  it("states the real slide count when the deck is short", async () => {
    const deckUsage: GeminiUsage = {
      model: "gemini-3.8-flash",
      promptTokens: 300,
      candidatesTokens: 200,
      totalTokens: 500,
      cachedTokens: 100,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    designDeckMock.mockResolvedValue({
      deck: deckWithSlides(4),
      usages: [deckUsage],
      failedCalls: [],
      requestedSlides: 8,
      countSatisfied: false,
    });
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
          textResponse("Your deck is ready.", chatTwoUsage)
        )
    );

    const measurement = await runAgentMeasured(
      runInput("Make a ppt for 8 slides about solar power")
    );

    expect(measurement.reply).toContain(
      "the deck has 5 slides; you asked for 8."
    );
    expect(measurement.metrics.outputShape).toMatchObject({
      slides: 5,
      contentSlides: 4,
      requestedSlides: 8,
      countSatisfied: false,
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
      usages: [reportUsage],
      failedCalls: [],
      requirements: {
        targetSections: 1,
        targetWords: 3,
        targetReferences: 0,
        requiredHeadings: [],
        depth: "standard",
        explicitSections: true,
        explicitWords: true,
        explicitReferences: false,
      },
      check: {
        satisfied: true,
        sections: 1,
        words: 3,
        references: 0,
        missingHeadings: [],
        issues: [],
      },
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

describe("runtime requirement enforcement", () => {
  const designUsage: GeminiUsage = {
    model: "gemini-3.5-flash-lite",
    promptTokens: 30,
    candidatesTokens: 20,
    totalTokens: 50,
    cachedTokens: 0,
    usageAvailable: true,
    fallbackAttempts: [],
  };

  it("retries with a forced directive when a PPT request gets only text", async () => {
    designDeckMock.mockResolvedValue({
      deck: deckWithSlides(3),
      usages: [designUsage],
      failedCalls: [],
      requestedSlides: 4,
      countSatisfied: true,
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(textResponse("Here is an outline.", chatOneUsage))
      .mockResolvedValueOnce(
        functionCallResponse(
          "create_presentation",
          { topic: "Water cycle", slide_count: 4 },
          chatOneUsage
        )
      )
      .mockResolvedValueOnce(textResponse("Your deck is ready.", chatTwoUsage));
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAgent(
      runInput("Make a 4-slide ppt about the water cycle")
    );

    expect(result.artifacts).toHaveLength(1);
    expect(designDeckMock).toHaveBeenCalledTimes(1);
    const secondBody = String(
      (fetchMock.mock.calls[1][1] as RequestInit).body
    );
    expect(secondBody).toContain("Runtime directive");
  });

  it("creates a report deterministically when the model still will not call the tool", async () => {
    designReportMock.mockResolvedValue({
      report: reportFixture,
      usage: designUsage,
      usages: [designUsage],
      failedCalls: [],
      requirements: {
        targetSections: 1,
        targetWords: 3,
        targetReferences: 0,
        requiredHeadings: [],
        depth: "standard",
        explicitSections: true,
        explicitWords: true,
        explicitReferences: false,
      },
      check: {
        satisfied: true,
        sections: 1,
        words: 3,
        references: 0,
        missingHeadings: [],
        issues: [],
      },
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(textResponse("I can outline that.", chatOneUsage))
        .mockResolvedValueOnce(textResponse("Here is an outline.", chatOneUsage))
        .mockResolvedValueOnce(textResponse("Your report is ready.", chatTwoUsage))
    );

    const result = await runAgent(runInput("Write a report on solar power"));

    expect(result.artifacts).toHaveLength(1);
    expect(result.artifacts[0].kind).toBe("docx");
    expect(designReportMock).toHaveBeenCalledTimes(1);
  });

  it("appends only the real returned sources to a research answer", async () => {
    searchWebMock.mockResolvedValue({
      results: [
        { title: "Source A", url: "https://a.example", snippet: "" },
        { title: "Source B", url: "https://b.example", snippet: "" },
      ],
      summary: "Solar is growing.",
      provider: "gemini",
      usage: null,
      failedCall: null,
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(
          textResponse(
            `Solar is growing (https://a.example). ${"evidence ".repeat(110)}`,
            chatTwoUsage
          )
        )
    );

    const measurement = await runAgentMeasured(
      runInput("Find 2 sources about solar")
    );

    expect(measurement.reply).toContain("Sources:");
    expect(measurement.reply).toContain("https://b.example");
    expect(measurement.metrics.searchResults).toBe(2);
    expect(measurement.metrics.outputShape?.links).toBe(2);
  });

  it("appends real sources when the student did not request a count", async () => {
    searchWebMock.mockResolvedValue({
      results: [
        { title: "Source A", url: "https://a.example", snippet: "" },
        { title: "Source B", url: "https://b.example", snippet: "" },
      ],
      summary: "",
      provider: "gemini",
      usage: null,
      failedCall: null,
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar news" }, chatOneUsage)
        )
        .mockResolvedValueOnce(
          textResponse("Solar adoption is rising.", chatTwoUsage)
        )
    );

    const result = await runAgent(
      runInput("What is the latest news on solar?")
    );

    expect(result.reply).toContain("Sources:");
    expect(result.reply).toContain("https://a.example");
    expect(result.reply).toContain("https://b.example");
  });

  it("removes invented URLs that search did not return", async () => {
    searchWebMock.mockResolvedValue({
      results: [{ title: "Source A", url: "https://a.example", snippet: "" }],
      summary: "",
      provider: "gemini",
      usage: null,
      failedCall: null,
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(
          textResponse(
            "Solar is growing (https://a.example). See also https://fake.example.",
            chatTwoUsage
          )
        )
    );

    const result = await runAgent(runInput("What is the latest news on solar?"));

    expect(result.reply).toContain("https://a.example");
    expect(result.reply).not.toContain("fake.example");
  });

  it("revises a text answer that ignores an explicit bullet count", async () => {
    const chatOnlyAgent: RunInput["agent"] = { ...agent, skills: ["chat"] };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          textResponse("• Photosynthesis makes energy.", chatOneUsage)
        )
        .mockResolvedValueOnce(
          textResponse(
            "• Photosynthesis converts light into chemical energy.\n• It happens in chloroplasts.",
            chatTwoUsage
          )
        )
    );

    const result = await runAgent({
      ...runInput("Explain photosynthesis in 2 bullet points"),
      agent: chatOnlyAgent,
    });

    expect(result.reply).toContain("chloroplasts");
    expect(result.reply.match(/^•/gm)).toHaveLength(2);
    expect(result.usage.calls).toHaveLength(2);
  });

  it("expands a research synthesis that is too thin for the requested sources", async () => {
    searchWebMock.mockResolvedValue({
      results: [
        { title: "Source A", url: "https://a.example", snippet: "" },
        { title: "Source B", url: "https://b.example", snippet: "" },
      ],
      summary: "",
      provider: "gemini",
      usage: null,
      failedCall: null,
    });
    const expanded = `${"evidence ".repeat(60)}${"findings ".repeat(60)}`;
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(textResponse("Solar is growing.", chatTwoUsage))
        .mockResolvedValueOnce(textResponse(expanded, chatTwoUsage))
    );

    const result = await runAgent(runInput("Find 2 sources about solar"));

    expect(result.reply).toContain("findings");
    expect(result.reply).toContain("https://a.example");
    expect(result.reply).toContain("https://b.example");
    expect(result.usage.calls).toHaveLength(3);
  });

  it("reuses a satisfied search result instead of searching again", async () => {
    searchWebMock.mockResolvedValue({
      results: [
        { title: "Source A", url: "https://a.example", snippet: "" },
        { title: "Source B", url: "https://b.example", snippet: "" },
      ],
      summary: "",
      provider: "gemini",
      usage: null,
      failedCall: null,
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(
          functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
        )
        .mockResolvedValueOnce(
          textResponse(
            `Solar is growing. ${"evidence ".repeat(110)}`,
            chatTwoUsage
          )
        )
    );

    const measurement = await runAgentMeasured(
      runInput("Find 2 sources about solar")
    );

    expect(searchWebMock).toHaveBeenCalledTimes(1);
    expect(measurement.metrics.toolCalls).toBe(1);
    expect(measurement.reply).toContain("Solar is growing.");
    expect(measurement.reply).toContain("https://a.example");
    expect(measurement.metrics.outputShape?.links).toBe(2);
  });

  it("delivers retrieved sources when the model never stops calling search", async () => {
    searchWebMock.mockResolvedValue({
      results: [
        { title: "Source A", url: "https://a.example", snippet: "" },
        { title: "Source B", url: "https://b.example", snippet: "" },
      ],
      summary: "",
      provider: "gemini",
      usage: null,
      failedCall: null,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        functionCallResponse("web_search", { query: "solar" }, chatOneUsage)
      )
    );

    const measurement = await runAgentMeasured(
      runInput("Find 2 sources about solar")
    );

    expect(searchWebMock).toHaveBeenCalledTimes(1);
    expect(measurement.metrics.hitStepLimit).toBe(true);
    expect(measurement.reply).toContain("real sources");
    expect(measurement.reply).toContain("https://a.example");
    expect(measurement.reply).toContain("https://b.example");
    // The model never answered, so task success stays honestly false.
    expect(measurement.taskSuccess).toBe(false);
  });

  it("reuses a created deck instead of building it twice", async () => {
    designDeckMock.mockResolvedValue({
      deck: deckWithSlides(3),
      usages: [designUsage],
      failedCalls: [],
      requestedSlides: 4,
      countSatisfied: true,
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Water cycle", slide_count: 4 },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(
          functionCallResponse(
            "create_presentation",
            { topic: "Water cycle", slide_count: 4 },
            chatOneUsage
          )
        )
        .mockResolvedValueOnce(textResponse("Your deck is ready.", chatTwoUsage))
    );

    const result = await runAgent(
      runInput("Make a 4-slide ppt about the water cycle")
    );

    expect(designDeckMock).toHaveBeenCalledTimes(1);
    expect(result.artifacts).toHaveLength(1);
  });
});
