import type { ComponentType } from "react";
import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import {
  AgentFactoryIcon,
  FileUploadIcon,
  SlidesIcon,
  ReportIcon,
  WebResearchIcon,
  WorkspaceIcon,
  AiIncludedIcon,
  ArrowRightIcon,
} from "@/components/Icons";

interface FeatureCardData {
  id: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  headline: string;
  description: string;
  accent: string;
  href: string;
  larger?: boolean;
}

const FEATURES: FeatureCardData[] = [
  {
    id: "agent-factory",
    icon: AgentFactoryIcon,
    label: "Agent factory",
    headline: "Describe it. It builds itself.",
    description:
      "Writedown designs the name, instructions, and skills from a plain-English request.",
    accent: "#d7f75b",
    href: "/studio",
    larger: true,
  },
  {
    id: "notes-in-context",
    icon: FileUploadIcon,
    label: "Notes in context",
    headline: "PDF, DOCX, TXT, MD uploads per agent",
    description:
      "Each agent carries its own material context — upload lecture notes, papers, or readings and start from there.",
    accent: "#7c6dff",
    href: "/studio",
  },
  {
    id: "slide-decks",
    icon: SlidesIcon,
    label: "Slide decks",
    headline: "PPTX export with speaker notes",
    description:
      "Turn notes into slide decks and export as PowerPoint with speaker notes for the whole talk.",
    accent: "#d7f75b",
    href: "/studio",
  },
  {
    id: "reports-and-assignments",
    icon: ReportIcon,
    label: "Reports and assignments",
    headline: "DOCX export with structured sections",
    description:
      "Draft reports and assignments as DOCX with structured sections like Introduction, Methods, Results, and Discussion.",
    accent: "#7c6dff",
    href: "/studio",
  },
  {
    id: "web-research",
    icon: WebResearchIcon,
    label: "Web research",
    headline: "Current sources instead of guesswork",
    description:
      "Agents run research and return cited sources you can actually use in your writing.",
    accent: "#ff7a59",
    href: "/studio",
  },
  {
    id: "one-workspace",
    icon: WorkspaceIcon,
    label: "One workspace",
    headline: "Agents, history, and files in one place",
    description:
      "Agents, chat history, uploaded files, and finished work live together in one private workspace.",
    accent: "#7c6dff",
    href: "/studio",
  },
  {
    id: "ai-included",
    icon: AiIncludedIcon,
    label: "AI included",
    headline: "No API key needed; optional personal Gemini key",
    description:
      "The AI runs through the studio — no key required. Add your own Gemini key if you want extra capacity.",
    accent: "#ff7a59",
    href: "/studio",
  },
];

function FeatureCard({ card }: { card: FeatureCardData }) {
  const Icon = card.icon;

  return (
    <Link
      href={card.href}
      aria-label={`${card.label}: ${card.headline}`}
      className="group relative flex h-full flex-col rounded-2xl border border-night-line/50 bg-night-soft/60 p-5 outline-none transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out hover:-translate-y-1 hover:border-night-line hover:bg-night-soft hover:shadow-[0_30px_60px_-24px_rgba(124,109,255,0.35)] focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-accent-indigo/10 opacity-60 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
      />

      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center gap-2">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-night-line bg-night"
            style={{ color: card.accent }}
          >
            <Icon className="h-5 w-5" />
          </span>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-night-muted">
            {card.label}
          </span>
        </div>

        <h3
          className={`mt-3 font-display font-semibold leading-snug text-soft-white ${
            card.larger ? "text-xl sm:text-2xl" : "text-lg"
          }`}
        >
          {card.headline}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-night-muted">
          {card.description}
        </p>

        {card.larger && (
          <div className="mt-auto flex items-center gap-2 border-t border-night-line/40 pt-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-lime">
              Most popular
            </span>
            <span className="ml-auto inline-flex min-h-10 items-center gap-1 rounded-lg border border-accent-lime/30 bg-accent-lime/10 px-2.5 py-1.5 text-xs font-medium text-accent-lime transition-colors group-hover:bg-accent-lime/20">
              Try it
              <ArrowRightIcon className="h-3 w-3" />
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

export default function FeatureBento() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="relative isolate overflow-hidden px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.14]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_0%] from-accent-indigo/15 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <Reveal className="mb-12 sm:mb-16">
          <SectionHeading
            id="features-heading"
            eyebrow="What you get"
            title="Built for the full study workflow"
            description="From raw notes to finished, submit-ready work — powered by agents that handle the hard parts."
          />
        </Reveal>

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((card, index) => {
            const isLast = index === FEATURES.length - 1;
            const spanClass = [
              card.larger ? "sm:col-span-2" : "",
              isLast ? "lg:col-span-2" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <Reveal
                key={card.id}
                delay={index * 0.045}
                className={spanClass}
              >
                <FeatureCard card={card} />
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
