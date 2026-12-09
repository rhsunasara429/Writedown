/**
 * Deterministic research-source handling.
 *
 * The research agent must return the number of real sources the student asked
 * for. This module extracts that contract from the student's message before the
 * model is called, so the runtime can validate the reply and append real links.
 */

export const DEFAULT_RESEARCH_SOURCES = 4;
export const MIN_RESEARCH_SOURCES = 1;
export const MAX_RESEARCH_SOURCES = 10;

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
};

const NUMBER_PATTERN = `\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")}`;

const SOURCE_ADJECTIVE =
  "(?:recent|credible|current|academic|reliable|independent|peer[- ]reviewed|scholarly)";
const SOURCE_COUNT_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*[-\\s]?\\s*(?:${SOURCE_ADJECTIVE}[,\\s]+)*(?:sources?|references?|links?|articles?|studies|papers?)\\b`,
  "i"
);
const VAGUE_COUNT_PATTERN = /\b(a\s+few|several|some|a\s+couple\s+of)\b/i;
const SOURCE_MENTION_PATTERN =
  /\b(sources?|links?|references?|citations?|urls?|bibliography|works\s+cited)\b/i;
const RECENCY_PATTERN = /\b(recent|current|latest|this\s+year|last\s+year|new)\b/i;
const YEAR_PATTERN = /\b(20\d{2})\b/;
const CITATION_PATTERN = /\b(APA|MLA|Chicago)\b/i;

export interface ResearchRequirements {
  targetSources: number;
  /** True when the student explicitly asked for sources or links. */
  explicitSources: boolean;
  recency: string | null;
  citationFormat: "APA" | "MLA" | "Chicago" | null;
}

function toNumber(raw: string): number | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized in NUMBER_WORDS) return NUMBER_WORDS[normalized];
  const value = Number.parseInt(normalized, 10);
  return Number.isFinite(value) ? value : null;
}

function clamp(value: number): number {
  return Math.min(MAX_RESEARCH_SOURCES, Math.max(MIN_RESEARCH_SOURCES, Math.round(value)));
}

export function extractResearchSourceCount(text: string): number | null {
  if (!text) return null;
  const match = text.match(SOURCE_COUNT_PATTERN);
  if (match) {
    const value = toNumber(match[1]);
    if (value !== null) return clamp(value);
  }
  if (VAGUE_COUNT_PATTERN.test(text)) return 3;
  return null;
}

export function resolveResearchRequirements(input: {
  message?: string;
  requirements?: string;
  historyMessages?: string[];
}): ResearchRequirements {
  const sources = [
    input.message ?? "",
    input.requirements ?? "",
    ...[...(input.historyMessages ?? [])].reverse(),
  ];

  let targetSources: number | null = null;
  let sourceMentioned = false;
  let recency: string | null = null;
  let citationFormat: ResearchRequirements["citationFormat"] = null;

  for (const source of sources) {
    if (!source) continue;
    if (targetSources === null) targetSources = extractResearchSourceCount(source);
    if (!sourceMentioned) sourceMentioned = SOURCE_MENTION_PATTERN.test(source);
    if (recency === null) {
      const year = source.match(YEAR_PATTERN);
      if (year) recency = year[1];
      else if (RECENCY_PATTERN.test(source)) recency = "recent";
    }
    if (citationFormat === null) {
      const citation = source.match(CITATION_PATTERN);
      if (citation) {
        citationFormat = citation[1].toUpperCase() as ResearchRequirements["citationFormat"];
      }
    }
  }

  return {
    targetSources: targetSources ?? DEFAULT_RESEARCH_SOURCES,
    explicitSources: sourceMentioned || targetSources !== null,
    recency,
    citationFormat,
  };
}

export function buildResearchRequirementsBlock(plan: ResearchRequirements): string {
  const recencyRule = plan.recency
    ? `Prefer sources from ${plan.recency === "recent" ? "the last two years" : plan.recency}.`
    : "";
  const citationRule = plan.citationFormat
    ? `Format citations in ${plan.citationFormat}.`
    : "";
  if (!plan.explicitSources) {
    return "Use web_search whenever the answer depends on current facts, statistics, or news, and cite the real URLs you retrieved.";
  }
  return `The student asked for ${plan.targetSources} real source${plan.targetSources === 1 ? "" : "s"}. Return exactly ${plan.targetSources} unique, working links. ${recencyRule} ${citationRule}`.trim();
}
