import { describe, expect, it } from "vitest";
import { GeminiRequestError } from "./gemini";
import {
  aggregateUsage,
  classifyError,
  countLinks,
  countWords,
  deriveTaskSuccess,
  evaluateScope,
  hasCompleteUsage,
  outputShapeFromArtifacts,
  sumTokenCounts,
} from "./usage-summary";
import type { Artifact, DeckSpec, GeminiUsage, ReportSpec } from "./types";

function usage(overrides: Partial<GeminiUsage> = {}): GeminiUsage {
  return {
    model: "gemini-3.5-flash-lite",
    promptTokens: 10,
    candidatesTokens: 5,
    totalTokens: 15,
    cachedTokens: 0,
    thoughtsTokens: 0,
    usageAvailable: true,
    fallbackAttempts: [],
    ...overrides,
  };
}

const deck: DeckSpec = {
  title: "Solar Deck",
  slides: [
    {
      layout: "bullets",
      title: "Why solar",
      bullets: ["Clean", "Cheap"],
      notes: "Mention falling costs.",
    },
    { layout: "quote", title: "Outlook", quote: "The sun always rises." },
  ],
};

const report: ReportSpec = {
  title: "Solar Report",
  sections: [
    { heading: "Introduction", paragraphs: ["Solar is growing quickly."] },
    {
      heading: "References",
      paragraphs: ["IEA, Solar Outlook 2026.", "IRENA, Cost Report 2025."],
    },
  ],
};

describe("usage aggregation", () => {
  it("sums counts and only marks totals complete when every call is complete", () => {
    const aggregate = aggregateUsage([
      usage(),
      usage({
        model: "gemini-3.8-flash",
        promptTokens: 20,
        candidatesTokens: 10,
        totalTokens: 30,
        cachedTokens: 5,
        thoughtsTokens: 2,
      }),
    ]);

    expect(aggregate.totalPromptTokens).toBe(30);
    expect(aggregate.totalCandidatesTokens).toBe(15);
    expect(aggregate.totalTokens).toBe(45);
    expect(aggregate.totalCachedTokens).toBe(5);
    expect(aggregate.totalThoughtsTokens).toBe(2);
    expect(aggregate.usageComplete).toBe(true);
    expect(aggregate.cachedUsageComplete).toBe(true);
    expect(aggregate.thoughtsUsageComplete).toBe(true);
    expect(aggregate.callsComplete).toBe(2);
    expect(aggregate.modelBreakdown).toEqual({
      "gemini-3.5-flash-lite": { calls: 1, tokens: 15 },
      "gemini-3.8-flash": { calls: 1, tokens: 30 },
    });
  });

  it("keeps missing counts null instead of treating them as zero", () => {
    const aggregate = aggregateUsage([
      usage({ candidatesTokens: null, totalTokens: null }),
    ]);

    expect(aggregate.totalPromptTokens).toBe(10);
    expect(aggregate.totalCandidatesTokens).toBeNull();
    expect(aggregate.totalTokens).toBeNull();
    expect(aggregate.usageComplete).toBe(false);
    expect(aggregate.callsComplete).toBe(0);
    expect(aggregate.callsWithUsage).toBe(1);
    expect(aggregate.callsWithoutUsage).toBe(0);
  });

  it("treats reported zeros as complete", () => {
    const aggregate = aggregateUsage([
      usage({
        promptTokens: 0,
        candidatesTokens: 0,
        totalTokens: 0,
        cachedTokens: 0,
        thoughtsTokens: 0,
      }),
    ]);

    expect(aggregate.totalTokens).toBe(0);
    expect(aggregate.usageComplete).toBe(true);
  });

  it("handles empty call lists without inventing totals", () => {
    const aggregate = aggregateUsage([]);

    expect(aggregate.totalTokens).toBeNull();
    expect(aggregate.usageComplete).toBe(false);
    expect(aggregate.callsWithUsage).toBe(0);
    expect(aggregate.callsWithoutUsage).toBe(0);
    expect(aggregate.modelBreakdown).toEqual({});
  });

  it("sums only when every value is available", () => {
    expect(sumTokenCounts([1, 2, 3])).toBe(6);
    expect(sumTokenCounts([1, null, 3])).toBeNull();
    expect(sumTokenCounts([])).toBe(0);
    expect(hasCompleteUsage(usage())).toBe(true);
    expect(hasCompleteUsage(usage({ totalTokens: null }))).toBe(false);
  });
});

describe("output shape", () => {
  it("counts words and unique links", () => {
    expect(countWords("  one two\nthree  ")).toBe(3);
    expect(
      countLinks(
        "See https://a.example and https://a.example plus https://b.example."
      )
    ).toBe(2);
  });

  it("measures deck structure without retaining content", () => {
    const artifact: Artifact = { kind: "pptx", deck };
    const shape = outputShapeFromArtifacts([artifact], "Your deck is ready.");

    expect(shape).toEqual({
      slides: 3,
      contentSlides: 2,
      bullets: 2,
      notes: 1,
      replyWords: 4,
    });
  });

  it("measures report structure, words and references", () => {
    const artifact: Artifact = { kind: "docx", report };
    const shape = outputShapeFromArtifacts([artifact], "Your report is ready.");

    expect(shape).toMatchObject({
      sections: 2,
      paragraphs: 3,
      words: 12,
      references: 2,
      replyWords: 4,
    });
  });

  it("keeps text-only replies measurable", () => {
    expect(outputShapeFromArtifacts([], "A short explanation.")).toEqual({
      replyWords: 3,
    });
    expect(outputShapeFromArtifacts([], "")).toBeNull();
  });
});

describe("scope evaluation", () => {
  it("uses reply words for text-only tasks", () => {
    const shape = { replyWords: 120, links: 2 };

    expect(evaluateScope(shape, { minWords: 100 })).toBe(true);
    expect(evaluateScope(shape, { minWords: 150 })).toBe(false);
    expect(evaluateScope(shape, { maxWords: 100 })).toBe(false);
  });

  it("uses artifact words for reports instead of reply words", () => {
    const shape = { words: 1200, replyWords: 8 };

    expect(evaluateScope(shape, { minWords: 1000 })).toBe(true);
    expect(evaluateScope(shape, { minWords: 1500 })).toBe(false);
  });

  it("evaluates slides, sections, references, paragraphs and links", () => {
    const shape = {
      contentSlides: 9,
      sections: 7,
      references: 4,
      paragraphs: 20,
      links: 5,
    };

    expect(
      evaluateScope(shape, {
        minSlides: 8,
        maxSlides: 10,
        minSections: 6,
        minReferences: 4,
        minParagraphs: 10,
        minLinks: 5,
      })
    ).toBe(true);
    expect(evaluateScope(shape, { minSlides: 12 })).toBe(false);
    expect(evaluateScope(shape, { minReferences: 5 })).toBe(false);
  });

  it("fails missing shape criteria and checks required skills", () => {
    expect(evaluateScope(null, { minSlides: 5 })).toBe(false);
    expect(
      evaluateScope({ skills: ["chat", "ppt"] }, {
        requiredSkills: ["chat", "ppt"],
      })
    ).toBe(true);
    expect(
      evaluateScope({ skills: ["chat"] }, { requiredSkills: ["chat", "ppt"] })
    ).toBe(false);
  });

  it("returns null when no scope criteria are present", () => {
    expect(evaluateScope({ replyWords: 10 }, null)).toBeNull();
    expect(evaluateScope({ replyWords: 10 }, {})).toBeNull();
  });
});

describe("task success and error classification", () => {
  it("requires a delivered model reply or an artifact", () => {
    expect(deriveTaskSuccess(true, "model", [])).toBe(true);
    expect(
      deriveTaskSuccess(true, "artifact_fallback", [
        { kind: "pptx", deck },
      ])
    ).toBe(true);
    expect(deriveTaskSuccess(true, "error_fallback", [])).toBe(false);
    expect(deriveTaskSuccess(false, "model", [])).toBe(false);
  });

  it("classifies Gemini request errors without provider details", () => {
    const error = new GeminiRequestError(
      "Writedown AI is busy right now. Please try again in a minute.",
      [
        {
          model: "gemini-3.5-flash-lite",
          error: "gemini-3.5-flash-lite: 503",
          errorCategory: "unavailable",
          httpStatus: 503,
          durationMs: 3,
        },
      ],
      {
        errorCategory: "unavailable",
        durationMs: 3,
        callType: "chat",
        callIndex: 0,
      }
    );

    expect(classifyError(error)).toEqual({
      category: "unavailable",
      httpStatus: 503,
      code: "503",
    });
  });

  it("classifies invalid output and unknown errors", () => {
    expect(
      classifyError(new Error("The deck designer returned an invalid outline."))
    ).toMatchObject({ category: "invalid_output" });
    expect(classifyError(new Error("something odd"))).toMatchObject({
      category: "unknown",
    });
  });
});
