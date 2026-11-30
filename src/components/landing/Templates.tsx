"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import SectionHeading from "@/components/landing/SectionHeading";
import Link from "next/link";
import {
  SlidesIcon,
  ReportIcon,
  WebResearchIcon,
  GraduationCapIcon,
  ArrowRightIcon,
} from "@/components/Icons";

type Category = "create" | "study" | "research";

type Template = {
  id: string;
  category: Category;
  icon: React.ComponentType<{ className?: string }>;
  headline: string;
  description: string;
  samplePrompt: string;
  accent: string;
};

const TEMPLATES: Template[] = [
  {
    id: "slide-smith",
    category: "create",
    icon: SlidesIcon,
    headline: "Slide Smith",
    description:
      "Turn lecture notes into slide decks and export them as PPTX with speaker notes.",
    samplePrompt:
      "“Make a 10-slide deck on DBMS normalization from my lecture notes.”",
    accent: "#d7f75b",
  },
  {
    id: "report-writer",
    category: "study",
    icon: ReportIcon,
    headline: "Report Writer",
    description:
      "Draft assignments and write-ups as DOCX with structured sections.",
    samplePrompt:
      "“Write a one-page lab report on enzyme kinetics in APA style.”",
    accent: "#7c6dff",
  },
  {
    id: "research-assistant",
    category: "research",
    icon: WebResearchIcon,
    headline: "Research Assistant",
    description:
      "Find current sources on the web and get cited summaries for your brief.",
    samplePrompt:
      "“Find current sources on renewable energy storage for my research brief.”",
    accent: "#ff7a59",
  },
  {
    id: "study-coach",
    category: "study",
    icon: GraduationCapIcon,
    headline: "Study Coach",
    description:
      "Get clear explanations and exam review built from your uploaded material.",
    samplePrompt:
      "“Explain the Krebs cycle like I'm studying for my biochemistry exam.”",
    accent: "#bcd8ff",
  },
] as const;

const FILTERS = [
  { id: "all", label: "All" },
  { id: "create", label: "Create" },
  { id: "study", label: "Study" },
  { id: "research", label: "Research" },
] as const;

function TemplateCard({
  t,
  hidden,
  className = "",
}: {
  t: Template;
  hidden: boolean;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const Icon = t.icon;

  const base =
    "relative flex flex-col rounded-2xl border p-5 sm:p-6 outline-none transition-colors duration-300";
  const classes = hidden
    ? `${base} opacity-60 border-night-line/30 bg-night/40`
    : `${base} border-night-line/50 bg-night-soft/60 group-hover:border-night-line/70 group-hover:bg-night-soft/80 ${className}`;

  return (
    <motion.div
      whileHover={
        reducedMotion
          ? undefined
          : {
              y: -4,
              boxShadow: `0 24px 40px -12px color-mix(in srgb, ${t.accent} 30%, transparent)`,
            }
      }
      whileTap={{ scale: 0.98 }}
      className={classes}
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-xl border mb-3 flex-shrink-0"
        style={{ borderColor: t.accent, color: t.accent }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span
        className="text-[10px] font-semibold uppercase tracking-[0.16em]"
        style={{ color: t.accent }}
      >
        {t.category.toUpperCase()}
      </span>
      <h3 className="mt-1 font-display font-semibold leading-snug text-soft-white">
        {t.headline}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-night-muted">
        {t.description}
      </p>
      <div className="mt-auto pt-5 border-t border-night-line/40">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted/60">
          Sample prompt
        </p>
        <p className="mt-1 text-sm leading-relaxed text-soft-white/90 italic">
          {t.samplePrompt}
        </p>
      </div>
      <Link
        href="/studio"
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-accent-lime/30 bg-accent-lime/10 px-3 py-2 text-[11px] font-semibold text-accent-lime transition-colors hover:bg-accent-lime/20 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-1"
      >
        Try this in the studio
        <ArrowRightIcon className="h-3 w-3" />
      </Link>
    </motion.div>
  );
}

export default function Templates() {
  const [activeFilter, setActiveFilter] = useState<Category | "all">("all");

  return (
    <section
      id="templates"
      aria-labelledby="templates-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <SectionHeading
          id="templates-heading"
          eyebrow="Templates"
          title="Start with a proven format"
          description="Pick a proven format and open it in the studio — lecture notes to decks, assignments to reports, and more."
        />

        <div className="mt-16 lg:mt-20">
          <div
            className="flex flex-wrap gap-2 mb-10 lg:mb-16"
            role="tablist"
            aria-label="Template categories"
          >
            {FILTERS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={activeFilter === f.id}
                onClick={() => setActiveFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium outline-none transition-colors ${
                  activeFilter === f.id
                    ? "bg-accent-lime text-night shadow-[0_0_20px_rgba(215,247,91,0.25)]"
                    : "text-night-muted/60 hover:text-soft-white hover:bg-night/40 focus-visible:ring-2 focus-visible:ring-accent-lime"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Mobile: horizontal scroll row. Cards stay visible and reachable. */}
          <div className="relative mb-4">
            <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-3">
              {TEMPLATES.map((t) => (
                <TemplateCard
                  key={t.id}
                  t={t}
                  hidden={activeFilter !== "all" && t.category !== activeFilter}
                  className="shrink-0 w-[min(300px,100%)]"
                />
              ))}
            </div>
            <div
              className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-r from-night via-night to-transparent pointer-events-none sm:hidden"
              aria-hidden="true"
            />
          </div>

          {/* Desktop: two-column grid. */}
          <div className="hidden lg:block grid grid-cols-2 gap-8 lg:gap-10">
            {TEMPLATES.map((t) => (
              <TemplateCard
                key={t.id}
                t={t}
                hidden={activeFilter !== "all" && t.category !== activeFilter}
              />
            ))}
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-dots absolute inset-0 opacity-[0.10]" />
      </div>
    </section>
  );
}
