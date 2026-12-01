/**
 * Shared motion tokens for the marketing surface.
 *
 * One easing curve and a small duration scale keep every reveal, hover, and
 * transition feeling like the same product. Durations are intentionally short:
 * nothing here should make a visitor wait to read.
 */

/** Expo-out — fast start, long calm settle. */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const DURATION = {
  /** Colour / opacity changes. */
  fast: 0.18,
  /** Hover lifts, small UI state changes. */
  base: 0.3,
  /** Section and card reveals. */
  slow: 0.5,
} as const;

/** Default in-view trigger used by scroll reveals. */
export const VIEWPORT = { once: true, amount: 0.2 } as const;
