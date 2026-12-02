"use client";

import { useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import HorizontalReveal from "@/components/landing/HorizontalReveal";
import Reveal from "@/components/landing/Reveal";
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
  skill: string;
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
    skill: "PPT Builder",
    description:
      "Turn lecture notes into slide decks and export them as PPTX with speaker notes.",
    samplePrompt:
      "“Make a 10-slide deck on DBMS normalization from my lecture notes.”",
    accent: "#d7f75b",
  },
  {
    id: "report-writer",
    category: "create",
    icon: ReportIcon,
    headline: "Report Writer",
    skill: "Report Builder",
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
    skill: "Research Assistant",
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
    skill: "Study Assistant",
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

function TemplateCard({ t }: { t: Template }) {
  const Icon = t.icon;

  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-night-line/50 bg-night-soft/60 p-5 transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out hover:-translate-y-1 hover:border-night-line/70 hover:bg-night-soft/80 hover:shadow-[0_24px_40px_-16px_rgba(124,109,255,0.35)] motion-reduce:hover:translate-y-0 sm:p-6">
      <span
        className="mb-3 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border"
        style={{ borderColor: t.accent, color: t.accent }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span
        className="inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
        style={{ borderColor: t.accent, color: t.accent }}
      >
        {t.skill}
      </span>
      <h3 className="mt-3 font-display font-semibold leading-snug text-soft-white">
        {t.headline}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-night-muted">
        {t.description}
      </p>
      <div className="mt-auto border-t border-night-line/40 pt-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted">
          Sample prompt
        </p>
        <p className="mt-1 text-sm italic leading-relaxed text-soft-white/90">
          {t.samplePrompt}
        </p>
      </div>
      <Link
        href="/studio"
        className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-accent-lime/30 bg-accent-lime/10 px-3 py-2 text-[11px] font-semibold text-accent-lime outline-none transition-colors hover:bg-accent-lime/20 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night-soft"
      >
        Use this in the studio
        <ArrowRightIcon className="h-3 w-3" />
      </Link>
    </article>
  );
}

export default function Templates() {
  const [activeFilter, setActiveFilter] = useState<Category | "all">("all");

  const visibleTemplates =
    activeFilter === "all"
      ? TEMPLATES
      : TEMPLATES.filter((template) => template.category === activeFilter);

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
        <Reveal>
          <SectionHeading
            id="templates-heading"
            eyebrow="Templates"
            title="Start from a template. Make it your own."
            description="Every template is a starting point you can adapt in your own words — then personalize the agent it builds."
          />
        </Reveal>

        <Reveal delay={0.06} className="mt-16 lg:mt-20">
          <div
            className="mb-8 flex flex-wrap gap-2 lg:mb-12"
            role="group"
            aria-label="Filter templates by category"
          >
            {FILTERS.map((filter) => {
              const selected = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveFilter(filter.id)}
                  className={`inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-lime ${
                    selected
                      ? "bg-accent-lime text-night shadow-[0_0_20px_rgba(215,247,91,0.25)]"
                      : "text-night-muted hover:bg-night/40 hover:text-soft-white"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <p className="sr-only" aria-live="polite">
            {visibleTemplates.length} of {TEMPLATES.length} templates shown.
          </p>

          {/* Mobile: horizontal snap row. Cards stay static so every card is
              readable and focusable before it scrolls into view. */}
          <div className="relative lg:hidden">
            <div className="scrollbar-hide -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-1 pb-3 pr-16">
              {visibleTemplates.map((template, index) => (
                <div
                  key={template.id}
                  className="w-[min(300px,100%)] shrink-0 snap-start"
                >
                  <HorizontalReveal delay={index * 0.06}>
                    <TemplateCard t={template} />
                  </HorizontalReveal>
                </div>
              ))}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -right-1 w-16 bg-gradient-to-r from-transparent via-night/80 to-night"
            />
          </div>

          {/* Desktop: two-column grid. */}
          <div className="hidden grid-cols-2 gap-8 lg:grid lg:gap-10">
            {visibleTemplates.map((template) => (
              <TemplateCard key={template.id} t={template} />
            ))}
          </div>
        </Reveal>
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-dots absolute inset-0 opacity-[0.10]" />
      </div>
    </section>
  );
}
