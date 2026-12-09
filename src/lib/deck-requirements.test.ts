import { describe, expect, it } from "vitest";
import {
  DEFAULT_TOTAL_SLIDES,
  MAX_TOTAL_SLIDES,
  MIN_TOTAL_SLIDES,
  buildDeckSystemPrompt,
  clampTotalSlides,
  extractRequestedSlideCount,
  resolveDeckTarget,
} from "./deck-requirements";

describe("extractRequestedSlideCount", () => {
  it.each([
    ["Make a ppt for 8 slides on solar energy", 8],
    ["make an 8-slide deck", 8],
    ["Create 8 slide presentation", 8],
    ["Can you do 12 pages?", 12],
    ["eight slides please", 8],
    ["a ten-slide deck about water", 10],
    ["a deck of 12 about history", 12],
    ["Slides: 6 on the topic", 6],
    ["give me 8 to 10 slides", 8],
    ["give me 8–10 slides", 8],
    ["give me 8 — 12 slides", 8],
  ])("parses %s", (text, expected) => {
    expect(extractRequestedSlideCount(text)).toBe(expected);
  });

  it.each([
    ["Make a presentation about solar energy", null],
    ["Give me an 8 minute presentation", null],
    ["The year 2026 was big", null],
    ["I have 3 topics to cover", null],
    ["", null],
  ])("returns null for %s", (text, expected) => {
    expect(extractRequestedSlideCount(text)).toBe(expected);
  });
});

describe("clampTotalSlides", () => {
  it("keeps values inside the supported range", () => {
    expect(clampTotalSlides(8)).toBe(8);
    expect(clampTotalSlides(1)).toBe(MIN_TOTAL_SLIDES);
    expect(clampTotalSlides(99)).toBe(MAX_TOTAL_SLIDES);
    expect(clampTotalSlides(Number.NaN)).toBe(DEFAULT_TOTAL_SLIDES);
  });
});

describe("resolveDeckTarget", () => {
  it("prefers the student's message over model-generated args", () => {
    expect(
      resolveDeckTarget({
        message: "Make a ppt for 8 slides",
        requirements: "12 slides, formal",
        toolSlideCount: 12,
      })
    ).toBe(8);
  });

  it("falls back to requirements, then the tool argument, then history, then the default", () => {
    expect(
      resolveDeckTarget({ message: "Make a deck", requirements: "6 slides" })
    ).toBe(6);
    expect(
      resolveDeckTarget({ message: "Make a deck", toolSlideCount: 5 })
    ).toBe(5);
    expect(
      resolveDeckTarget({
        message: "Now generate it",
        historyMessages: ["Make a ppt for 8 slides", "Sounds good"],
      })
    ).toBe(8);
    expect(resolveDeckTarget({ message: "Make a deck" })).toBe(
      DEFAULT_TOTAL_SLIDES
    );
  });

  it("clamps out-of-range tool arguments", () => {
    expect(
      resolveDeckTarget({ message: "Make a deck", toolSlideCount: 100 })
    ).toBe(MAX_TOTAL_SLIDES);
  });
});

describe("buildDeckSystemPrompt", () => {
  it("asks for one fewer content slide than the requested total", () => {
    const prompt = buildDeckSystemPrompt(8);
    expect(prompt).toContain("Generate exactly 7 content slides");
    expect(prompt).toContain("exactly 8 slides total");
    expect(prompt).toContain("Fewer or more slides is a failure");
    expect(prompt).not.toContain("8 to 9 content slides");
  });

  it("adapts layout guidance for very short decks", () => {
    const prompt = buildDeckSystemPrompt(2);
    expect(prompt).toContain("Generate exactly 1 content slide");
    expect(prompt).toContain("do not force section, stat, or quote slides");
  });
});
