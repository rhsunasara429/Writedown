/**
 * Deterministic report-length and structure handling.
 *
 * Report size must never depend on the model remembering a prompt line. The
 * student's own words are parsed here and passed to the report designer as an
 * explicit contract. Defaults only apply when the student gave no size at all.
 */

import type { ReportSpec } from "./types";

export const DEFAULT_REPORT_SECTIONS = 6;
export const DEFAULT_REPORT_WORDS = 1000;
export const DEFAULT_REPORT_REFERENCES = 4;
export const MIN_REPORT_SECTIONS = 1;
export const MAX_REPORT_SECTIONS = 12;
export const MIN_REPORT_WORDS = 200;
export const MAX_REPORT_WORDS = 5000;
export const MIN_REPORT_REFERENCES = 1;
export const MAX_REPORT_REFERENCES = 10;

export type ReportDepth = "short" | "standard" | "detailed";

export interface ReportRequirements {
  targetSections: number;
  targetWords: number;
  targetReferences: number;
  requiredHeadings: string[];
  depth: ReportDepth;
  /** True when the student explicitly named a section count. */
  explicitSections: boolean;
  /** True when the student explicitly named a word count. */
  explicitWords: boolean;
  /** True when the student explicitly asked for references/sources. */
  explicitReferences: boolean;
}

export interface ReportCheck {
  satisfied: boolean;
  sections: number;
  words: number;
  references: number;
  missingHeadings: string[];
  issues: string[];
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
};

const NUMBER_PATTERN = `\\d{1,4}|${Object.keys(NUMBER_WORDS).join("|")}`;

const WORD_TARGET_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*[-\\s]?\\s*words?\\b`,
  "i"
);
const EXPLICIT_SECTION_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*[-\\s]?\\s*(?:total\\s+)?sections?\\b`,
  "i"
);
const BODY_SECTION_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*[-\\s]?\\s*body\\s+sections?\\b`,
  "i"
);
const ONE_SECTION_PATTERN = /\b(?:a\s+)?(?:one|single)[-\s]section\b/i;
const REFERENCE_TARGET_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*[-\\s]?\\s*(?:credible\\s+|academic\\s+|recent\\s+)?(?:references?|sources?|citations?)\\b`,
  "i"
);
const NO_REFERENCES_PATTERN =
  /\b(?:no|zero|without)\s+(?:a\s+|any\s+)?(?:credible\s+|academic\s+|recent\s+)?(?:references?|sources?|citations?)\b/i;
const REFERENCES_MENTIONED_PATTERN =
  /\b(references?|bibliography|works\s+cited|sources?|citations?)\b/i;

const HEADING_HINTS: { pattern: RegExp; heading: string }[] = [
  { pattern: /\bcounter[-\s]?argument\b/i, heading: "Counterargument" },
  { pattern: /\bstakeholder(?:\s+analysis)?\b/i, heading: "Stakeholder Analysis" },
  { pattern: /\brisks?\b/i, heading: "Risks" },
  { pattern: /\brecommendations?\b/i, heading: "Recommendations" },
  { pattern: /\bmethodolog(?:y|ies)\b|\bmethods?\b/i, heading: "Methodology" },
  { pattern: /\bresults?\b/i, heading: "Results" },
  { pattern: /\bdiscussion\b/i, heading: "Discussion" },
  { pattern: /\blimitations?\b/i, heading: "Limitations" },
  { pattern: /\bconclusion\b/i, heading: "Conclusion" },
  { pattern: /\bintroduction\b/i, heading: "Introduction" },
];

const STRUCTURAL_HEADINGS = new Set([
  "introduction",
  "conclusion",
  "references",
  "bibliography",
  "works cited",
]);

function toNumber(raw: string): number | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized in NUMBER_WORDS) return NUMBER_WORDS[normalized];
  const value = Number.parseInt(normalized, 10);
  return Number.isFinite(value) ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function extractReportWordTarget(text: string): number | null {
  if (!text) return null;
  const match = text.match(WORD_TARGET_PATTERN);
  if (!match) return null;
  const value = toNumber(match[1]);
  return value === null ? null : clamp(value, MIN_REPORT_WORDS, MAX_REPORT_WORDS);
}

export function extractReportSectionTarget(text: string): number | null {
  if (!text) return null;
  if (ONE_SECTION_PATTERN.test(text)) return 1;

  const body = text.match(BODY_SECTION_PATTERN);
  if (body) {
    const bodyCount = toNumber(body[1]);
    if (bodyCount !== null) {
      const hasIntro = /\bintroduction\b/i.test(text);
      const hasConclusion = /\bconclusion\b/i.test(text);
      const hasReferences = REFERENCES_MENTIONED_PATTERN.test(text);
      return clamp(
        bodyCount + (hasIntro ? 1 : 0) + (hasConclusion ? 1 : 0) + (hasReferences ? 1 : 0),
        MIN_REPORT_SECTIONS,
        MAX_REPORT_SECTIONS
      );
    }
  }

  const explicit = text.match(EXPLICIT_SECTION_PATTERN);
  if (explicit) {
    const value = toNumber(explicit[1]);
    if (value !== null) {
      return clamp(value, MIN_REPORT_SECTIONS, MAX_REPORT_SECTIONS);
    }
  }

  return null;
}

export function extractReportReferenceTarget(text: string): number | null {
  if (!text) return null;
  if (NO_REFERENCES_PATTERN.test(text)) return 0;
  const match = text.match(REFERENCE_TARGET_PATTERN);
  if (!match) return null;
  const value = toNumber(match[1]);
  return value === null
    ? null
    : clamp(value, 0, MAX_REPORT_REFERENCES);
}

export function extractReportDepth(text: string): ReportDepth | null {
  if (!text) return null;
  if (/\b(short|brief|concise|quick|one[-\s]page)\b/i.test(text)) return "short";
  if (/\b(comprehensive|detailed|in[-\s]depth|thorough|long|extensive)\b/i.test(text)) {
    return "detailed";
  }
  return null;
}

export function extractRequiredHeadings(text: string): string[] {
  if (!text) return [];
  const headings = new Set<string>();

  for (const hint of HEADING_HINTS) {
    if (hint.pattern.test(text)) headings.add(hint.heading);
  }

  const sectionPattern =
    /\b(?:include|add|with|using)\s+(?:an?\s+)?([a-z][a-z0-9\s-]{2,40}?)\s+section\b/gi;
  let match: RegExpExecArray | null;
  while ((match = sectionPattern.exec(text)) !== null) {
    const heading = match[1].trim().replace(/\s+/g, " ");
    const normalized = heading.toLowerCase();
    if (!STRUCTURAL_HEADINGS.has(normalized) && heading.length > 1) {
      headings.add(heading.replace(/\b\w/g, (letter) => letter.toUpperCase()));
    }
  }

  return [...headings];
}

function deriveSectionsFromWords(words: number): number {
  return clamp(Math.round(words / 180), 3, 10);
}

function deriveWordsFromSections(sections: number): number {
  return clamp(sections * 180, MIN_REPORT_WORDS, MAX_REPORT_WORDS);
}

export function resolveReportRequirements(input: {
  message?: string;
  requirements?: string;
  historyMessages?: string[];
}): ReportRequirements {
  const message = input.message ?? "";
  const requirements = input.requirements ?? "";
  const history = input.historyMessages ?? [];

  const sources = [message, requirements, ...[...history].reverse()];

  let targetWords: number | null = null;
  let targetSections: number | null = null;
  let targetReferences: number | null = null;
  let depth: ReportDepth | null = null;
  let referencesMentioned = false;
  const headings = new Set<string>();

  for (const source of sources) {
    if (!source) continue;
    if (targetWords === null) targetWords = extractReportWordTarget(source);
    if (targetSections === null) targetSections = extractReportSectionTarget(source);
    if (targetReferences === null) targetReferences = extractReportReferenceTarget(source);
    if (depth === null) depth = extractReportDepth(source);
    if (!referencesMentioned) referencesMentioned = REFERENCES_MENTIONED_PATTERN.test(source);
    for (const heading of extractRequiredHeadings(source)) headings.add(heading);
  }

  const explicitSections = targetSections !== null;
  const explicitWords = targetWords !== null;
  const explicitReferences = targetReferences !== null || referencesMentioned;

  const resolvedDepth: ReportDepth =
    depth ??
    (targetWords !== null && targetWords <= 650
      ? "short"
      : targetWords !== null && targetWords >= 1800
        ? "detailed"
        : "standard");

  if (targetSections === null) {
    if (resolvedDepth === "short") targetSections = 3;
    else if (targetWords !== null) targetSections = deriveSectionsFromWords(targetWords);
    else targetSections = DEFAULT_REPORT_SECTIONS;
  }

  if (targetWords === null) {
    if (resolvedDepth === "short") targetWords = 500;
    else targetWords = deriveWordsFromSections(targetSections);
  }

  if (targetReferences === null) {
    targetReferences =
      targetSections === 1 && !referencesMentioned
        ? 0
        : DEFAULT_REPORT_REFERENCES;
  }

  return {
    targetSections: clamp(targetSections, MIN_REPORT_SECTIONS, MAX_REPORT_SECTIONS),
    targetWords: clamp(targetWords, MIN_REPORT_WORDS, MAX_REPORT_WORDS),
    targetReferences: clamp(
      targetReferences,
      0,
      MAX_REPORT_REFERENCES
    ),
    requiredHeadings: [...headings],
    depth: resolvedDepth,
    explicitSections,
    explicitWords,
    explicitReferences,
  };
}

export function buildReportSystemPrompt(plan: ReportRequirements): string {
  const headingRule = plan.requiredHeadings.length
    ? `- Include these required sections with clear headings: ${plan.requiredHeadings.join(", ")}.`
    : "";
  const sectionRule = plan.explicitSections
    ? `- Generate exactly ${plan.targetSections} sections total. The student asked for this count; fewer or more is a failure.`
    : `- Use ${plan.targetSections} sections total.`;
  const wordRule = plan.explicitWords
    ? `- Target about ${Math.round(plan.targetWords * 1.05)} words total. The student asked for about ${plan.targetWords} words; do not go below ${plan.targetWords}.`
    : `- Target about ${plan.targetWords} words total.`;
  const referenceRule =
    plan.targetReferences > 0
      ? `- Include a References section with ${plan.targetReferences} credible sources.`
      : "- Do not add a References section; the student asked for a single section and did not request sources.";
  const referenceParagraphRule =
    plan.targetReferences > 0
      ? "- Put one reference per paragraph inside the References section so the count is unambiguous."
      : "";

  return `You are a college assignment report writer.

Return ONLY valid JSON:
{
  "title": "report title",
  "sections": [
    { "heading": "section heading", "paragraphs": ["paragraph one", "paragraph two"] }
  ]
}

Rules:
${sectionRule}
- The section count includes the Introduction, body sections, Conclusion, and References when those are requested.
${wordRule}
- Write 80 to 220 words per paragraph. Count the words before responding.
${referenceRule}
${referenceParagraphRule}
- Academic but clear language, suitable for a college submission.
- Plain text only: no markdown, no bullet symbols inside paragraphs.
${headingRule}
- If the student provided notes or requirements, base the content on them.`;
}

export function countReportWords(report: ReportSpec): number {
  return report.sections.reduce(
    (total, section) =>
      total +
      section.paragraphs.reduce(
        (sum, paragraph) => sum + paragraph.trim().split(/\s+/).filter(Boolean).length,
        0
      ),
    0
  );
}

function isReferencesHeading(heading: string): boolean {
  return /\b(references?|bibliography|works\s+cited)\b/i.test(heading);
}

export function countReportReferences(report: ReportSpec): number {
  return report.sections
    .filter((section) => isReferencesHeading(section.heading))
    .reduce((total, section) => total + section.paragraphs.length, 0);
}

export function checkReport(report: ReportSpec, plan: ReportRequirements): ReportCheck {
  const sections = report.sections.length;
  const words = countReportWords(report);
  const references = countReportReferences(report);
  const issues: string[] = [];

  const sectionOk = plan.explicitSections ? sections === plan.targetSections : Math.abs(sections - plan.targetSections) <= 1;
  if (!sectionOk) {
    issues.push(
      `Expected ${plan.targetSections} section${plan.targetSections === 1 ? "" : "s"}, got ${sections}.`
    );
  }

  const minWords = Math.round(
    plan.targetWords * (plan.explicitWords ? 0.95 : 0.8)
  );
  const maxWords = Math.round(plan.targetWords * 1.15);
  if (words < minWords) {
    issues.push(`Expected about ${plan.targetWords} words, got ${words}.`);
  } else if (words > maxWords) {
    issues.push(`Expected about ${plan.targetWords} words, got ${words}.`);
  }

  if (plan.explicitReferences && references < plan.targetReferences) {
    issues.push(
      `Expected ${plan.targetReferences} references, got ${references}.`
    );
  }

  const missingHeadings = plan.requiredHeadings.filter((heading) => {
    const normalized = heading.toLowerCase();
    return !report.sections.some((section) =>
      section.heading.toLowerCase().includes(normalized)
    );
  });
  if (missingHeadings.length) {
    issues.push(`Missing required sections: ${missingHeadings.join(", ")}.`);
  }

  return {
    satisfied: issues.length === 0,
    sections,
    words,
    references,
    missingHeadings,
    issues,
  };
}
