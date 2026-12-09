/**
 * Deterministic deck-length handling.
 *
 * Slide counts must never depend on the model remembering a prompt line. The
 * student's own words are parsed here, then passed to the deck designer as an
 * explicit target. The target always counts every slide in the final file,
 * including the generated cover slide.
 */

export const DEFAULT_TOTAL_SLIDES = 9;
export const MIN_TOTAL_SLIDES = 2;
export const MAX_TOTAL_SLIDES = 20;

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

const NUMBER_PATTERN = `\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")}`;
const SLIDE_UNIT = "(?:slides?|pages?)";
const RANGE_SEPARATOR = "(?:-|\\u2013|\\u2014|to|through)";

const RANGE_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*${RANGE_SEPARATOR}\\s*(${NUMBER_PATTERN})\\s*${SLIDE_UNIT}\\b`,
  "i"
);
const COUNT_PATTERN = new RegExp(
  `\\b(${NUMBER_PATTERN})\\s*-?\\s*${SLIDE_UNIT}\\b`,
  "i"
);
const DECK_OF_PATTERN = new RegExp(
  `\\bdeck\\s+of\\s+(${NUMBER_PATTERN})\\b`,
  "i"
);
const LABEL_PATTERN = new RegExp(
  `\\b${SLIDE_UNIT}\\s*[:=]?\\s*(${NUMBER_PATTERN})\\b`,
  "i"
);

function toNumber(raw: string): number | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized in NUMBER_WORDS) return NUMBER_WORDS[normalized];
  const value = Number.parseInt(normalized, 10);
  return Number.isFinite(value) ? value : null;
}

/**
 * Extracts an explicitly requested slide/page count. Ranges use their lower
 * bound so the generated deck still satisfies the student's minimum.
 */
export function extractRequestedSlideCount(text: string): number | null {
  if (!text) return null;

  const range = text.match(RANGE_PATTERN);
  if (range) {
    const lower = toNumber(range[1]);
    if (lower !== null) return lower;
  }

  const counted = text.match(COUNT_PATTERN);
  if (counted) {
    const value = toNumber(counted[1]);
    if (value !== null) return value;
  }

  const deckOf = text.match(DECK_OF_PATTERN);
  if (deckOf) {
    const value = toNumber(deckOf[1]);
    if (value !== null) return value;
  }

  const labeled = text.match(LABEL_PATTERN);
  if (labeled) {
    const value = toNumber(labeled[1]);
    if (value !== null) return value;
  }

  return null;
}

export function clampTotalSlides(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TOTAL_SLIDES;
  return Math.min(
    MAX_TOTAL_SLIDES,
    Math.max(MIN_TOTAL_SLIDES, Math.round(value))
  );
}

function parseToolCount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string") {
    const extracted = extractRequestedSlideCount(value);
    if (extracted !== null) return extracted;
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) return numeric;
  }
  return null;
}

/**
 * Resolves the final slide target. The student's current message always wins
 * over model-generated tool arguments; requirements are the next fallback.
 */
export function resolveDeckTarget(input: {
  message?: string;
  requirements?: string;
  toolSlideCount?: unknown;
  historyMessages?: string[];
}): number {
  for (const text of [input.message, input.requirements]) {
    const parsed = extractRequestedSlideCount(text ?? "");
    if (parsed !== null) return clampTotalSlides(parsed);
  }

  const toolCount = parseToolCount(input.toolSlideCount);
  if (toolCount !== null) return clampTotalSlides(toolCount);

  const history = input.historyMessages ?? [];
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const parsed = extractRequestedSlideCount(history[index]);
    if (parsed !== null) return clampTotalSlides(parsed);
  }

  return DEFAULT_TOTAL_SLIDES;
}

/**
 * Builds the deck system prompt around an exact total slide count. The cover
 * is generated separately by the renderer, so the model is asked for the
 * remaining content slides.
 */
export function buildDeckSystemPrompt(totalSlides: number): string {
  const total = clampTotalSlides(totalSlides);
  const contentSlides = Math.max(1, total - 1);
  const contentNoun = contentSlides === 1 ? "slide" : "slides";
  const layoutRule =
    contentSlides >= 5
      ? "- Include exactly one section slide near the middle, one stat slide, and one quote slide."
      : "- Choose layouts that fit the content; do not force section, stat, or quote slides into a deck this short.";

  return `You are a senior presentation designer for college students.

Return ONLY valid JSON:
{
  "title": "punchy deck title, max 8 words",
  "subtitle": "one clear subtitle",
  "kicker": "short category label",
  "theme": "midnight or light or sunset",
  "cover_query": "2-4 word stock photo search keywords for the cover",
  "slides": [
    {
      "layout": "bullets | stat | quote | section",
      "kicker": "short label",
      "title": "punchy headline, max 8 words",
      "bullets": ["3 to 4 bullets, each under 12 words"],
      "stat": {"value": "e.g. 85%", "label": "what it means in one line"},
      "quote": "a memorable line",
      "attribution": "who said it",
      "image_query": "2-4 word stock photo search keywords for this section",
      "notes": "2-3 sentences of speaker notes"
    }
  ]
}

Rules:
- Generate exactly ${contentSlides} content ${contentNoun}. The renderer adds one cover slide, so the final .pptx must contain exactly ${total} slides total.
- Count the objects in the "slides" array before responding. Fewer or more slides is a failure.
- Never use generic titles like Introduction, Overview, or Conclusion.
${layoutRule}
- Bullets must be specific, insightful, and short. No filler.
- Speaker notes must sound like a student explaining the slide naturally.
- Choose the theme that fits the topic mood.
- The student's requirements are mandatory. Follow every explicit constraint about slide count, audience, focus, and tone.
- If the student provided notes or requirements, base the content on them.`;
}
