import { type ReactNode } from "react";

interface SectionHeadingProps {
  /** Small label above the title — e.g. "What you get" */
  eyebrow?: string;
  /** Main heading text. Required. */
  title: ReactNode;
  /** Optional descriptive subtext. */
  description?: ReactNode;
  /** Text alignment. Defaults to "center". */
  align?: "left" | "center";
  /** Surface tone. "light" for parchment/white product tiles (DESIGN.md). */
  tone?: "dark" | "light";
  /** Additional className on the container. */
  className?: string;
  /** Forwarded id — placed on the h2 for aria-labelledby. */
  id?: string;
}

/**
 * Reusable eyebrow / title / description heading block for landing sections.
 *
 * Usage:
 * ```tsx
 * <SectionHeading
 *   eyebrow="Why Writedown"
 *   title="From notes to finished work in minutes"
 *   description="Paste your lecture notes and let AI agents turn them into polished slides, reports, and study guides."
 * />
 * ```
 */
export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  tone = "dark",
  className = "",
  id,
}: SectionHeadingProps) {
  const alignClass = align === "left" ? "text-left" : "text-center";
  const descAlignClass = align === "left" ? "" : "mx-auto";
  const eyebrowClass =
    tone === "light"
      ? "border-hairline-strong bg-surface-strong text-ink"
      : "border-hairline bg-surface-strong text-ink";
  const titleClass = tone === "light" ? "text-ink" : "text-soft-white";
  const descClass =
    tone === "light" ? "text-body" : "text-night-muted";

  return (
    <div className={`${alignClass} ${className}`}>
      {eyebrow && (
        <p className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-widest ${eyebrowClass}`}>
          {eyebrow}
        </p>
      )}

      <h2
        id={id}
        className={`text-balance font-display text-3xl font-light leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15] ${titleClass}`}
      >
        {title}
      </h2>

      {description && (
        <p
          className={`mt-4 max-w-2xl text-pretty text-base leading-relaxed sm:text-lg ${descClass} ${descAlignClass}`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
