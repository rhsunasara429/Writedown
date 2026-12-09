import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESEARCH_SOURCES,
  buildResearchRequirementsBlock,
  extractResearchSourceCount,
  resolveResearchRequirements,
} from "./research-requirements";

describe("extractResearchSourceCount", () => {
  it.each([
    ["Find 3 credible sources about solar", 3],
    ["Give me five recent articles", 5],
    ["Use 2 references", 2],
    ["Find two recent, credible sources", 2],
    ["Find a few sources", 3],
    ["Find several studies", 3],
  ])("parses %s", (text, expected) => {
    expect(extractResearchSourceCount(text)).toBe(expected);
  });

  it("returns null when no count is stated", () => {
    expect(extractResearchSourceCount("Find sources about solar")).toBeNull();
    expect(extractResearchSourceCount("What is solar power?")).toBeNull();
  });
});

describe("resolveResearchRequirements", () => {
  it("keeps the requested source count and marks it explicit", () => {
    const plan = resolveResearchRequirements({
      message: "Find 4 recent sources on renewable energy and cite them in APA.",
    });

    expect(plan).toMatchObject({
      targetSources: 4,
      explicitSources: true,
      recency: "recent",
      citationFormat: "APA",
    });
  });

  it("uses a default count but still marks a source request explicit", () => {
    const plan = resolveResearchRequirements({
      message: "Give me sources about renewable energy",
    });

    expect(plan.targetSources).toBe(DEFAULT_RESEARCH_SOURCES);
    expect(plan.explicitSources).toBe(true);
  });

  it("is not explicit when the student never asked for sources", () => {
    const plan = resolveResearchRequirements({
      message: "What is renewable energy?",
    });

    expect(plan.explicitSources).toBe(false);
  });

  it("prefers a stated year over the word recent", () => {
    const plan = resolveResearchRequirements({
      message: "Find 3 sources from 2024 about solar",
    });

    expect(plan.recency).toBe("2024");
  });
});

describe("buildResearchRequirementsBlock", () => {
  it("states the exact source count", () => {
    const block = buildResearchRequirementsBlock(
      resolveResearchRequirements({ message: "Find 3 sources about solar" })
    );

    expect(block).toContain("3 real sources");
    expect(block).toContain("exactly 3 unique, working links");
  });

  it("asks for real URLs when no explicit count was given", () => {
    const block = buildResearchRequirementsBlock(
      resolveResearchRequirements({ message: "What is the latest in solar?" })
    );

    expect(block).toContain("cite the real URLs");
  });
});
