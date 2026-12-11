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
      ? "border-[#0066cc]/30 bg-[#0066cc]/10 text-[#0066cc]"
      : "border-accent-lime/30 bg-accent-lime/10 text-accent-lime";
  const titleClass = tone === "light" ? "text-[#1d1d1f]" : "text-soft-white";
  const descClass =
    tone === "light" ? "text-[#6e6e73]" : "text-night-muted";

  return (
    <div className={`${alignClass} ${className}`}>
      {eyebrow && (
        <p className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-widest ${eyebrowClass}`}>
          {eyebrow}
        </p>
      )}

      <h2
        id={id}
        className={`text-balance font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15] ${titleClass}`}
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
