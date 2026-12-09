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

function slide(index: number) {
  return {
    layout: "bullets",
    title: `Slide ${index}`,
    bullets: ["a", "b", "c"],
    notes: "Speaker notes.",
  };
}

function deckWith(count: number, title = "Test Deck") {
  return {
    title,
    slides: Array.from({ length: count }, (_, index) => slide(index + 1)),
  };
}

function requestBody(
  fetchMock: { mock: { calls: unknown[][] } },
  callIndex: number
): {
  systemInstruction: { parts: { text: string }[] };
  contents: { parts: { text: string }[] }[];
  generationConfig: { temperature?: number };
} {
  const init = fetchMock.mock.calls[callIndex][1] as RequestInit;
  return JSON.parse(String(init.body));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("design usage", () => {
  it("returns deck usage from the Gemini call", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(deckWith(1))))
    );

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 2,
    });

    expect(result.deck.title).toBe("Test Deck");
    expect(result.usages[0]).toMatchObject({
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
    expect(result.countSatisfied).toBe(true);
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
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(deckWith(1))))
    );

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 2,
      call: { executionId: "exec-1", callIndex: 4 },
    });

    expect(result.usages[0]).toMatchObject({
      executionId: "exec-1",
      callType: "deck_design",
      callIndex: 4,
      outputValid: true,
    });
  });

  it("marks design usage unavailable when Gemini omits metadata", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(geminiResponse(JSON.stringify(deckWith(1)), null))
    );

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 2,
    });

    expect(result.usages[0]).toMatchObject({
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

    const error = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 2,
    }).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(Error);
    expect(getGeminiUsageFromError(error)).toMatchObject({
      promptTokens: 100,
      candidatesTokens: 50,
      totalTokens: 150,
    });
  });

  it("retries once when the first deck output is invalid", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(geminiResponse("not valid json"))
      .mockResolvedValue(geminiResponse(JSON.stringify(deckWith(1))));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 2,
      repairCall: () => ({ executionId: "exec-retry", callIndex: 7 }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.deck.slides).toHaveLength(1);
    expect(result.countSatisfied).toBe(true);
    expect(result.usages).toHaveLength(2);
    expect(result.usages[0].outputValid).toBe(false);
    expect(result.usages[1]).toMatchObject({
      executionId: "exec-retry",
      callIndex: 7,
      outputValid: true,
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

describe("deck length enforcement", () => {
  it("asks the designer for an exact content-slide count", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(geminiResponse(JSON.stringify(deckWith(7))));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 8,
    });

    const body = requestBody(fetchMock, 0);
    expect(body.systemInstruction.parts[0].text).toContain(
      "Generate exactly 7 content slides"
    );
    expect(body.systemInstruction.parts[0].text).toContain(
      "exactly 8 slides total"
    );
    expect(body.contents[0].parts[0].text).toContain(
      "Deck length: exactly 8 slides total"
    );
    expect(body.generationConfig.temperature).toBe(0.6);
    expect(result.deck.slides).toHaveLength(7);
    expect(result.requestedSlides).toBe(8);
    expect(result.countSatisfied).toBe(true);
  });

  it("trims a deck that exceeds the requested count", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(geminiResponse(JSON.stringify(deckWith(6))));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 4,
    });

    expect(result.deck.slides).toHaveLength(3);
    expect(result.deck.slides[0].title).toBe("Slide 1");
    expect(result.usages).toHaveLength(1);
    expect(result.countSatisfied).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("repairs a short deck with exactly the missing number of slides", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(deckWith(4))))
      .mockResolvedValueOnce(
        geminiResponse(
          JSON.stringify({
            slides: [
              { layout: "stat", title: "Repair 1", stat: { value: "85%", label: "Growth" }, notes: "n" },
              { layout: "bullets", title: "Repair 2", bullets: ["a", "b", "c"], notes: "n" },
              { layout: "quote", title: "Repair 3", quote: "A line", attribution: "Someone", notes: "n" },
            ],
          })
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 8,
      repairCall: () => ({ executionId: "exec-1", callIndex: 5 }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.deck.slides).toHaveLength(7);
    expect(result.deck.slides.map((s) => s.title)).toContain("Repair 3");
    expect(result.usages).toHaveLength(2);
    expect(result.usages[1]).toMatchObject({
      executionId: "exec-1",
      callType: "deck_design",
      callIndex: 5,
      outputValid: true,
    });
    expect(result.countSatisfied).toBe(true);
    expect(requestBody(fetchMock, 1).systemInstruction.parts[0].text).toContain(
      "completing an existing college presentation deck"
    );
    expect(requestBody(fetchMock, 1).contents[0].parts[0].text).toContain(
      "Add exactly 3 content slides"
    );
  });

  it("returns the best deck when the repair is still short", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(geminiResponse(JSON.stringify(deckWith(4))))
        .mockResolvedValueOnce(
          geminiResponse(
            JSON.stringify({ slides: [{ layout: "bullets", title: "Repair 1", bullets: ["a"] }] })
          )
        )
    );

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 8,
      repairCall: () => ({ executionId: "exec-1", callIndex: 5 }),
    });

    expect(result.deck.slides).toHaveLength(5);
    expect(result.countSatisfied).toBe(false);
    expect(result.usages).toHaveLength(2);
  });

  it("keeps the first deck when the repair call fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(deckWith(4))))
      .mockResolvedValue(new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 8,
      repairCall: () => ({ executionId: "exec-1", callIndex: 5 }),
    });

    expect(result.deck.slides).toHaveLength(4);
    expect(result.countSatisfied).toBe(false);
    expect(result.failedCalls).toHaveLength(1);
    expect(result.failedCalls[0]).toMatchObject({
      callType: "deck_design",
      callIndex: 5,
      errorCategory: "unavailable",
    });
  });

  it("marks invalid repair output without dropping the first deck", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(geminiResponse(JSON.stringify(deckWith(4))))
        .mockResolvedValueOnce(geminiResponse("not valid json"))
    );

    const result = await designDeck("test-key", "Solar power", "", "", {
      targetSlides: 8,
      repairCall: () => ({ executionId: "exec-1", callIndex: 5 }),
    });

    expect(result.deck.slides).toHaveLength(4);
    expect(result.countSatisfied).toBe(false);
    expect(result.usages[1].outputValid).toBe(false);
  });
});

describe("report length enforcement", () => {
  function words(count: number): string {
    return Array.from({ length: count }, () => "content").join(" ");
  }

  const passingReport = {
    title: "Solar Report",
    sections: [
      { heading: "Introduction", paragraphs: [words(260)] },
      { heading: "Body", paragraphs: [words(260)] },
      { heading: "References", paragraphs: ["Source one.", "Source two."] },
    ],
  };

  const shortReport = {
    title: "Solar Report",
    sections: [{ heading: "Introduction", paragraphs: ["Solar is growing."] }],
  };

  it("uses the student's section and word counts in the first prompt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(geminiResponse(JSON.stringify(shortReport)));
    vi.stubGlobal("fetch", fetchMock);

    await designReport("test-key", "Solar power", "", "", {
      message: "Write a 500-word report with 3 sections and 2 sources",
    });

    const prompt = requestBody(fetchMock, 0).systemInstruction.parts[0].text;
    expect(prompt).toContain("exactly 3 sections");
    expect(prompt).toContain("about 500 words");
    expect(prompt).toContain("2 credible sources");
  });

  it("repairs a report that misses the requested length", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(shortReport)))
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(passingReport)));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designReport("test-key", "Solar power", "", "", {
      message: "Write a 500-word report with 3 sections and 2 sources",
      repairCall: () => ({ executionId: "exec-2", callIndex: 5 }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.check.satisfied).toBe(true);
    expect(result.report.sections).toHaveLength(3);
    expect(result.usages).toHaveLength(2);
    expect(result.usages[1]).toMatchObject({
      executionId: "exec-2",
      callType: "report_design",
      callIndex: 5,
      outputValid: true,
    });
    expect(requestBody(fetchMock, 1).systemInstruction.parts[0].text).toContain(
      "revising an existing college report"
    );
    expect(requestBody(fetchMock, 1).contents[0].parts[0].text).toContain(
      "Expected 3 sections"
    );
  });

  it("keeps the first report when the repair draft is further from the target", async () => {
    const nearReport = {
      title: "Solar Report",
      sections: [
        { heading: "Introduction", paragraphs: [words(230)] },
        { heading: "Body", paragraphs: [words(230)] },
        { heading: "References", paragraphs: ["Source one.", "Source two."] },
      ],
    };
    const farReport = {
      title: "Solar Report",
      sections: [
        { heading: "Introduction", paragraphs: [words(50)] },
        { heading: "Body", paragraphs: [words(50)] },
        { heading: "References", paragraphs: ["Source one.", "Source two."] },
      ],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(nearReport)))
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(farReport)));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designReport("test-key", "Solar power", "", "", {
      message: "Write a 500-word report with 3 sections and 2 sources",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.check.words).toBe(464);
    expect(result.report.sections[0].paragraphs[0]).toBe(words(230));
  });

  it("keeps the first report when the repair call fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(geminiResponse(JSON.stringify(shortReport)))
      .mockResolvedValue(new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await designReport("test-key", "Solar power", "", "", {
      message: "Write a 500-word report with 3 sections and 2 sources",
      repairCall: () => ({ executionId: "exec-3", callIndex: 5 }),
    });

    expect(result.report.sections).toHaveLength(1);
    expect(result.check.satisfied).toBe(false);
    expect(result.usages).toHaveLength(1);
    expect(result.failedCalls).toHaveLength(1);
    expect(result.failedCalls[0]).toMatchObject({
      callType: "report_design",
      callIndex: 5,
      errorCategory: "unavailable",
    });
  });
});
