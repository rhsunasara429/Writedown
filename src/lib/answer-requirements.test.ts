import { describe, expect, it } from "vitest";
import {
  buildAnswerRequirementsBlock,
  checkAnswer,
  countBullets,
  extractAnswerDepth,
  extractBulletTarget,
  extractMaxWords,
  extractRequiredItems,
  hasAnswerRequirements,
  resolveAnswerRequirements,
} from "./answer-requirements";

describe("extractBulletTarget", () => {
  it.each([
    ["Explain it in 3 bullet points", 3],
    ["Give me five bullets", 5],
    ["Use 1 bullet", 1],
  ])("parses %s", (text, expected) => {
    expect(extractBulletTarget(text)).toBe(expected);
  });

  it("returns null without a bullet count", () => {
    expect(extractBulletTarget("Explain photosynthesis")).toBeNull();
  });
});

describe("extractMaxWords", () => {
  it.each([
    ["Keep it under 100 words", 100],
    ["Answer in 50 words", 50],
    ["No more than 75 words", 75],
  ])("parses %s", (text, expected) => {
    expect(extractMaxWords(text)).toBe(expected);
  });

  it("returns null without a word limit", () => {
    expect(extractMaxWords("Explain photosynthesis")).toBeNull();
  });
});

describe("extractRequiredItems", () => {
  it("splits an explicit include list", () => {
    expect(
      extractRequiredItems("Include definitions, examples, and common mistakes")
    ).toEqual(["definitions", "examples", "common mistakes"]);
  });

  it("treats cover and address lists as required items", () => {
    expect(
      extractRequiredItems(
        "Cover purpose, number of divisions, and genetic variation."
      )
    ).toEqual(["purpose", "number of divisions", "genetic variation"]);
    expect(
      extractRequiredItems("Address the risks, costs, and next steps.")
    ).toEqual(["risks", "costs", "next steps"]);
  });

  it("returns nothing when there is no include list", () => {
    expect(extractRequiredItems("Explain photosynthesis")).toEqual([]);
  });
});

describe("extractAnswerDepth", () => {
  it("classifies short and detailed requests", () => {
    expect(extractAnswerDepth("Give me a brief answer")).toBe("short");
    expect(extractAnswerDepth("Give me a detailed explanation")).toBe("detailed");
    expect(extractAnswerDepth("Explain photosynthesis")).toBeNull();
  });
});

describe("resolveAnswerRequirements", () => {
  it("combines format, length, and required items", () => {
    const plan = resolveAnswerRequirements({
      message:
        "Explain photosynthesis in 3 bullet points, under 100 words. Include definitions, examples, and common mistakes.",
    });

    expect(plan).toMatchObject({
      targetBullets: 3,
      maxWords: 100,
      numbered: false,
      requiredItems: ["definitions", "examples", "common mistakes"],
      depth: "standard",
    });
    expect(hasAnswerRequirements(plan)).toBe(true);
  });

  it("has no requirements for a plain question", () => {
    const plan = resolveAnswerRequirements({ message: "What is photosynthesis?" });
    expect(hasAnswerRequirements(plan)).toBe(false);
  });

  it("sets a minimum depth for comprehensive answers", () => {
    const plan = resolveAnswerRequirements({
      message: "Create a comprehensive exam prep guide on ecology",
    });

    expect(plan.depth).toBe("detailed");
    expect(plan.minWords).toBe(450);
  });

  it("does not set a conflicting minimum when a word cap is explicit", () => {
    const plan = resolveAnswerRequirements({
      message: "Give me a comprehensive answer in under 200 words",
    });

    expect(plan.maxWords).toBe(200);
    expect(plan.minWords).toBeNull();
  });

  it("sets a depth floor for numbered study plans", () => {
    const plan = resolveAnswerRequirements({
      message:
        "Build a five-day study plan. For each day list the topics, one active-recall exercise, and a short self-check.",
    });

    expect(plan.numbered).toBe(true);
    expect(plan.depth).toBe("standard");
    expect(plan.minWords).toBe(250);
  });
});

describe("buildAnswerRequirementsBlock", () => {
  it("states the explicit constraints", () => {
    const block = buildAnswerRequirementsBlock(
      resolveAnswerRequirements({
        message: "Explain it in 3 bullet points under 100 words",
      })
    );

    expect(block).toContain("exactly 3 bullet points");
    expect(block).toContain("at or under 100 words");
  });
});

describe("checkAnswer", () => {
  const plan = resolveAnswerRequirements({
    message:
      "Explain photosynthesis in 3 bullet points, under 100 words. Include definitions, examples, and common mistakes.",
  });

  it("passes a reply that follows the requested shape", () => {
    const reply = [
      "• Definition: photosynthesis converts light into chemical energy.",
      "• Example: a leaf producing oxygen in sunlight.",
      "• Common mistakes: confusing respiration with photosynthesis.",
    ].join("\n");

    const check = checkAnswer(reply, plan);
    expect(countBullets(reply)).toBe(3);
    expect(check.satisfied).toBe(true);
  });

  it("reports the wrong bullet count and missing items", () => {
    const reply = "• Definition: photosynthesis converts light into energy.";

    const check = checkAnswer(reply, plan);
    expect(check.satisfied).toBe(false);
    expect(check.bulletCount).toBe(1);
    expect(check.issues.join(" ")).toContain("Expected 3 bullet points");
    expect(check.missingItems).toEqual(
      expect.arrayContaining(["examples", "common mistakes"])
    );
  });
});
