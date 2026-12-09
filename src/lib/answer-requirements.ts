/**
 * Deterministic answer-shape handling for the chat skill.
 *
 * Students often state a format explicitly: "in 3 bullet points", "under 100
 * words", or "include definitions, examples, and common mistakes". Those are
 * requirements, not suggestions. The runtime extracts them here and can ask
 * for one revision when the first reply misses them.
 */

export type AnswerDepth = "short" | "standard" | "detailed";

export interface AnswerRequirements {
  targetBullets: number | null;
  maxWords: number | null;
  /** Minimum depth for comprehensive answers. */
  minWords: number | null;
  numbered: boolean;
  requiredItems: string[];
  depth: AnswerDepth;
}

export interface AnswerCheck {
  satisfied: boolean;
  bulletCount: number;
  wordCount: number;
  missingItems: string[];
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
};

const NUMBER_PATTERN = `\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")}`;

const BULLET_COUNT_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*(?:bullet\\s*points?|bullets?)\\b`,
  "i"
);
const MAX_WORDS_PATTERN = new RegExp(
  `(?:in|under|max(?:imum)?(?:\\s+of)?|no\\s+more\\s+than|within|at\\s+most|less\\s+than)\\s*(\\d{1,3})\\s*words?\\b`,
  "i"
);
const NUMBERED_PATTERN = /\b(numbered|step[-\s]by[-\s]step|steps?|list)\b/i;
const INCLUDE_PATTERN = /\b(?:include|cover|address)\s+(.+?)(?:\.\s*$|$)/i;

const STOP_WORDS = new Set([
  "about",
  "after",
  "also",
  "and",
  "answer",
  "before",
  "brief",
  "clear",
  "could",
  "cover",
  "each",
  "from",
  "give",
  "have",
  "include",
  "into",
  "list",
  "make",
  "must",
  "need",
  "only",
  "other",
  "please",
  "provide",
  "should",
  "short",
  "some",
  "that",
  "their",
  "them",
  "then",
  "these",
  "they",
  "this",
  "three",
  "using",
  "want",
  "with",
  "words",
  "your",
]);

function toNumber(raw: string): number | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized in NUMBER_WORDS) return NUMBER_WORDS[normalized];
  const value = Number.parseInt(normalized, 10);
  return Number.isFinite(value) ? value : null;
}

function cleanItem(value: string): string {
  return value
    .replace(/^(?:a|an|the)\s+/i, "")
    .replace(/[.;]+$/, "")
    .trim();
}

export function extractBulletTarget(text: string): number | null {
  if (!text) return null;
  const match = text.match(BULLET_COUNT_PATTERN);
  if (!match) return null;
  const value = toNumber(match[1]);
  if (value === null) return null;
  return Math.min(10, Math.max(1, value));
}

export function extractMaxWords(text: string): number | null {
  if (!text) return null;
  const match = text.match(MAX_WORDS_PATTERN);
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function extractRequiredItems(text: string): string[] {
  if (!text) return [];
  const match = text.match(INCLUDE_PATTERN);
  if (!match) return [];
  return match[1]
    .split(/,\s*(?:and\s+)?|\s+and\s+/i)
    .map(cleanItem)
    .filter((item) => item.length >= 3 && !/^\d+\s*$/.test(item))
    .slice(0, 8);
}

export function extractAnswerDepth(text: string): AnswerDepth | null {
  if (!text) return null;
  if (
    /\b(short|brief|concise|quick)\s+(answer|explanation|summary|paragraph|overview|response|version|introduction)\b/i.test(
      text
    ) ||
    /\bbriefly\b/i.test(text)
  ) {
    return "short";
  }
  if (/\b(comprehensive|detailed|in[-\s]depth|thorough|long|complete)\b/i.test(text)) {
    return "detailed";
  }
  return null;
}

export function resolveAnswerRequirements(input: {
  message?: string;
  historyMessages?: string[];
}): AnswerRequirements {
  const sources = [input.message ?? "", ...[...(input.historyMessages ?? [])].reverse()];

  let targetBullets: number | null = null;
  let maxWords: number | null = null;
  let numbered = false;
  let depth: AnswerDepth | null = null;
  const requiredItems = new Set<string>();

  for (const source of sources) {
    if (!source) continue;
    if (targetBullets === null) targetBullets = extractBulletTarget(source);
    if (maxWords === null) maxWords = extractMaxWords(source);
    if (!numbered) numbered = NUMBERED_PATTERN.test(source);
    if (depth === null) depth = extractAnswerDepth(source);
    for (const item of extractRequiredItems(source)) requiredItems.add(item);
  }

  return {
    targetBullets,
    maxWords,
    minWords:
      maxWords === null && depth === "detailed"
        ? 450
        : maxWords === null && numbered
          ? 250
          : null,
    numbered,
    requiredItems: [...requiredItems],
    depth: depth ?? "standard",
  };
}

export function hasAnswerRequirements(plan: AnswerRequirements): boolean {
  return (
    plan.targetBullets !== null ||
    plan.maxWords !== null ||
    plan.minWords !== null ||
    plan.numbered ||
    plan.requiredItems.length > 0 ||
    plan.depth !== "standard"
  );
}

export function buildAnswerRequirementsBlock(plan: AnswerRequirements): string {
  const lines: string[] = [];
  if (plan.targetBullets !== null) {
    lines.push(
      `- Use exactly ${plan.targetBullets} bullet point${plan.targetBullets === 1 ? "" : "s"} for the main answer.`
    );
  }
  if (plan.maxWords !== null) {
    lines.push(`- Keep the whole reply at or under ${plan.maxWords} words.`);
  }
  if (plan.minWords !== null) {
    lines.push(
      `- Write at least ${plan.minWords} words; the student asked for a comprehensive answer.`
    );
  }
  if (plan.numbered) {
    lines.push("- Present the steps as a numbered list.");
  }
  if (plan.requiredItems.length) {
    lines.push(
      `- The student explicitly asked you to include: ${plan.requiredItems.join("; ")}. Cover every item.`
    );
  }
  if (plan.depth === "short") {
    lines.push("- Keep the answer brief and direct.");
  } else if (plan.depth === "detailed") {
    lines.push("- Be comprehensive; the student asked for a detailed answer.");
  }
  return lines.length
    ? `Student's explicit answer requirements:\n${lines.join("\n")}`
    : "";
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function countBullets(text: string): number {
  return (text.match(/^\s*(?:[-*•]|\d+[.)])\s+\S/gm) ?? []).length;
}

function stemWord(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (/(?:ses|xes|zes|ches|shes)$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

function itemKeywords(item: string): string[] {
  return item
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 4 && !STOP_WORDS.has(word))
    .map(stemWord)
    .filter((word) => word.length >= 4);
}

function itemPresent(reply: string, item: string): boolean {
  const words = itemKeywords(item);
  if (!words.length) return true;
  const normalized = reply
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map(stemWord);
  return words.some((word) => normalized.includes(word));
}

export function checkAnswer(reply: string, plan: AnswerRequirements): AnswerCheck {
  const bulletCount = countBullets(reply);
  const wordCount = countWords(reply);
  const missingItems = plan.requiredItems.filter((item) => !itemPresent(reply, item));
  const issues: string[] = [];

  if (plan.targetBullets !== null && bulletCount !== plan.targetBullets) {
    issues.push(
      `Expected ${plan.targetBullets} bullet point${plan.targetBullets === 1 ? "" : "s"}, got ${bulletCount}.`
    );
  }
  if (plan.maxWords !== null && wordCount > Math.round(plan.maxWords * 1.15)) {
    issues.push(`Expected at most ${plan.maxWords} words, got ${wordCount}.`);
  }
  if (plan.minWords !== null && wordCount < plan.minWords) {
    issues.push(`Expected at least ${plan.minWords} words, got ${wordCount}.`);
  }
  if (missingItems.length) {
    issues.push(`Missing requested items: ${missingItems.join(", ")}.`);
  }

  return {
    satisfied: issues.length === 0,
    bulletCount,
    wordCount,
    missingItems,
    issues,
  };
}
