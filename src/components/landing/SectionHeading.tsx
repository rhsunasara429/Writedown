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
  className = "",
  id,
}: SectionHeadingProps) {
  const alignClass = align === "left" ? "text-left" : "text-center";
  const descAlignClass = align === "left" ? "" : "mx-auto";

  return (
    <div className={`${alignClass} ${className}`}>
      {eyebrow && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent-lime">
          {eyebrow}
        </p>
      )}

      <h2
        id={id}
        className="text-balance font-display text-3xl font-bold leading-tight tracking-tight text-soft-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]"
      >
        {title}
      </h2>

      {description && (
        <p
          className={`mt-4 max-w-2xl text-pretty text-base leading-relaxed text-night-muted sm:text-lg ${descAlignClass}`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
