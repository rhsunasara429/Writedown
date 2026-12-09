import { describe, expect, it } from "vitest";
import type { ReportSpec } from "./types";
import {
  DEFAULT_REPORT_REFERENCES,
  DEFAULT_REPORT_SECTIONS,
  buildReportSystemPrompt,
  checkReport,
  countReportReferences,
  countReportWords,
  extractReportDepth,
  extractReportReferenceTarget,
  extractReportSectionTarget,
  extractReportWordTarget,
  resolveReportRequirements,
} from "./report-requirements";

describe("extractReportWordTarget", () => {
  it.each([
    ["Write a 600-word report on recycling", 600],
    ["I need about 1200 words", 1200],
    ["Write eight hundred words", null],
    ["Write a short report", null],
    ["", null],
  ])("parses %s", (text, expected) => {
    expect(extractReportWordTarget(text)).toBe(expected);
  });
});

describe("extractReportSectionTarget", () => {
  it("counts body sections plus requested structural sections", () => {
    expect(
      extractReportSectionTarget(
        "Include an introduction, three body sections, a conclusion, and a References section."
      )
    ).toBe(6);
  });

  it("honours a single-section request", () => {
    expect(extractReportSectionTarget("Write a short one-section lab report")).toBe(1);
    expect(extractReportSectionTarget("a single section memo")).toBe(1);
  });

  it("reads an explicit total section count", () => {
    expect(extractReportSectionTarget("Use exactly 4 sections total")).toBe(4);
  });

  it("returns null when no section count is given", () => {
    expect(extractReportSectionTarget("Write a report on solar power")).toBeNull();
  });
});

describe("extractReportReferenceTarget", () => {
  it("parses references and sources", () => {
    expect(extractReportReferenceTarget("Include four credible sources")).toBe(4);
    expect(extractReportReferenceTarget("Use 6 references")).toBe(6);
  });

  it("returns null when no count is given", () => {
    expect(extractReportReferenceTarget("Include a References section")).toBeNull();
  });

  it("honours an explicit zero-reference request", () => {
    expect(extractReportReferenceTarget("Use 0 references")).toBe(0);
    expect(extractReportReferenceTarget("Write it without references")).toBe(0);
  });
});

describe("extractReportDepth", () => {
  it("classifies short and detailed requests", () => {
    expect(extractReportDepth("A short lab report")).toBe("short");
    expect(extractReportDepth("A comprehensive research report")).toBe("detailed");
    expect(extractReportDepth("A report")).toBeNull();
  });
});

describe("resolveReportRequirements", () => {
  it("uses the student's explicit word and section counts", () => {
    const plan = resolveReportRequirements({
      message:
        "Write a 600-word report on campus recycling. Include an introduction, three body sections, a conclusion, and a References section with four credible sources.",
    });

    expect(plan).toMatchObject({
      targetWords: 600,
      targetSections: 6,
      targetReferences: 4,
      explicitWords: true,
      explicitSections: true,
      explicitReferences: true,
    });
  });

  it("does not force the old six-to-eight-section default on a short report", () => {
    const plan = resolveReportRequirements({
      message: "Write a short one-section lab report",
    });

    expect(plan.targetSections).toBe(1);
    expect(plan.targetReferences).toBe(0);
    expect(plan.depth).toBe("short");
    expect(plan.targetWords).toBe(500);
    expect(plan.explicitSections).toBe(true);
    expect(buildReportSystemPrompt(plan)).not.toContain(
      "Include a References section"
    );
  });

  it("keeps an explicit no-references request at zero", () => {
    const plan = resolveReportRequirements({
      message: "Write a short one-section report without references",
    });

    expect(plan.targetReferences).toBe(0);
    expect(plan.explicitReferences).toBe(true);
    expect(buildReportSystemPrompt(plan)).not.toContain(
      "Include a References section"
    );
  });

  it("keeps defaults only when the student gave no size", () => {
    const plan = resolveReportRequirements({ message: "Write a report on solar power" });

    expect(plan.targetSections).toBe(DEFAULT_REPORT_SECTIONS);
    expect(plan.targetReferences).toBe(DEFAULT_REPORT_REFERENCES);
    expect(plan.explicitSections).toBe(false);
    expect(plan.explicitWords).toBe(false);
  });

  it("lets the latest message win over history", () => {
    const plan = resolveReportRequirements({
      message: "Actually make it 400 words",
      historyMessages: ["Write a 1200-word report on solar power"],
    });

    expect(plan.targetWords).toBe(400);
    expect(plan.explicitWords).toBe(true);
  });
});

describe("buildReportSystemPrompt", () => {
  it("states the exact dynamic contract", () => {
    const prompt = buildReportSystemPrompt(
      resolveReportRequirements({
        message: "Write a 600-word report with four sources",
      })
    );

    expect(prompt).toContain("about 600 words");
    expect(prompt).toContain("4 credible sources");
    expect(prompt).not.toContain("6 to 8 sections");
  });

  it("marks explicit counts as hard requirements", () => {
    const prompt = buildReportSystemPrompt(
      resolveReportRequirements({
        message: "Write a 500-word report with exactly 3 sections",
      })
    );

    expect(prompt).toContain("exactly 3 sections");
    expect(prompt).toContain("The student asked for this count");
  });
});

const reportFixture: ReportSpec = {
  title: "Campus Recycling",
  sections: [
    { heading: "Introduction", paragraphs: ["Intro paragraph."] },
    { heading: "Body", paragraphs: ["Body paragraph."] },
    { heading: "Conclusion", paragraphs: ["Conclusion paragraph."] },
    {
      heading: "References",
      paragraphs: ["Source one.", "Source two."],
    },
  ],
};

describe("report checking", () => {
  it("counts words and references", () => {
    expect(countReportWords(reportFixture)).toBe(10);
    expect(countReportReferences(reportFixture)).toBe(2);
  });

  it("reports every unmet requirement", () => {
    const plan = resolveReportRequirements({
      message: "Write a 600-word report with 3 sections and 4 sources",
    });
    const check = checkReport(reportFixture, plan);

    expect(check.satisfied).toBe(false);
    expect(check.sections).toBe(4);
    expect(check.words).toBe(10);
    expect(check.references).toBe(2);
    expect(check.issues.join(" ")).toContain("Expected 3 sections");
    expect(check.issues.join(" ")).toContain("Expected about 600 words");
    expect(check.issues.join(" ")).toContain("Expected 4 references");
  });

  it("passes when the contract is met", () => {
    const plan = {
      targetSections: 4,
      targetWords: 10,
      targetReferences: 2,
      requiredHeadings: [],
      depth: "standard" as const,
      explicitSections: true,
      explicitWords: true,
      explicitReferences: true,
    };
    const check = checkReport(reportFixture, plan);

    expect(check.satisfied).toBe(true);
  });
});
