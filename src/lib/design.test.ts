import { afterEach, describe, expect, it, vi } from "vitest";
import { designDeck, designReport } from "./design";
import { getGeminiUsageFromError } from "./gemini";

const usageMetadata = {
  promptTokenCount: 100,
  candidatesTokenCount: 50,
  totalTokenCount: 150,
  cachedContentTokenCount: 20,
};

function geminiResponse(
  text: string,
  metadata: Record<string, number> | null = usageMetadata
): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
      ...(metadata ? { usageMetadata: metadata } : {}),
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("design usage", () => {
  it("returns deck usage from the Gemini call", async () => {
    const deck = {
      title: "Test Deck",
      slides: [
        { layout: "bullets", title: "First", bullets: ["a", "b", "c"] },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(deck)))
    );

    const result = await designDeck("test-key", "Solar power", "", "");

    expect(result.deck.title).toBe("Test Deck");
    expect(result.usage).toMatchObject({
      model: "gemini-3.5-flash-lite",
      promptTokens: 100,
      candidatesTokens: 50,
      totalTokens: 150,
      cachedTokens: 20,
      usageAvailable: true,
      fallbackAttempts: [],
      callType: "deck_design",
      callIndex: 0,
      outputValid: true,
    });
  });

  it("returns report usage from the Gemini call", async () => {
    const report = {
      title: "Test Report",
      sections: [{ heading: "Introduction", paragraphs: ["Body text."] }],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(report)))
    );

    const result = await designReport("test-key", "Solar power", "", "");

    expect(result.report.title).toBe("Test Report");
    expect(result.usage).toMatchObject({
      model: "gemini-3.5-flash-lite",
      promptTokens: 100,
      candidatesTokens: 50,
      totalTokens: 150,
      cachedTokens: 20,
    });
  });

  it("propagates execution and call identity into design usage", async () => {
    const deck = {
      title: "Identity Deck",
      slides: [{ layout: "bullets", title: "First", bullets: ["a"] }],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(deck)))
    );

    const result = await designDeck("test-key", "Solar power", "", "", {
      executionId: "exec-1",
      callIndex: 4,
    });

    expect(result.usage).toMatchObject({
      executionId: "exec-1",
      callType: "deck_design",
      callIndex: 4,
      outputValid: true,
    });
  });

  it("marks design usage unavailable when Gemini omits metadata", async () => {
    const deck = {
      title: "No Usage Deck",
      slides: [{ layout: "bullets", title: "First", bullets: ["a"] }],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(deck), null))
    );

    const result = await designDeck("test-key", "Solar power", "", "");

    expect(result.usage).toMatchObject({
      promptTokens: null,
      candidatesTokens: null,
      totalTokens: null,
      cachedTokens: null,
      usageAvailable: false,
    });
  });

  it("attaches usage when the model output cannot be parsed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse("not valid json"))
    );

    const error = await designDeck("test-key", "Solar power", "", "").catch(
      (cause: unknown) => cause
    );

    expect(error).toBeInstanceOf(Error);
    expect(getGeminiUsageFromError(error)).toMatchObject({
      promptTokens: 100,
      candidatesTokens: 50,
      totalTokens: 150,
    });
  });

  it("attaches usage when the model output fails validation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify({ title: "" })))
    );

    const error = await designReport("test-key", "Solar power", "", "").catch(
      (cause: unknown) => cause
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      "The report writer returned an invalid outline."
    );
    expect(getGeminiUsageFromError(error)).toMatchObject({
      totalTokens: 150,
      outputValid: false,
      callType: "report_design",
    });
  });
});
