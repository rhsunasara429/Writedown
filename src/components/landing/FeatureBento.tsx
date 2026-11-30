"use client";

import type { ComponentType } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import SectionHeading from "@/components/landing/SectionHeading";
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

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.08 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
  },
};

function FeatureCard({ card }: { card: FeatureCardData }) {
  const reducedMotion = useReducedMotion();
  const Icon = card.icon;

  return (
    <motion.div
      className="group relative"
      variants={itemVariants}
    >
      <motion.a
        whileHover={
          reducedMotion
            ? undefined
            : {
                y: card.larger ? -6 : -4,
                boxShadow: `0 30px 60px -24px color-mix(in srgb, ${card.accent} 38%, transparent)`,
              }
        }
        whileTap={{ scale: 0.97 }}
        href={card.href}
        className={`relative flex h-full flex-col rounded-2xl border border-night-line/50 bg-night-soft/60 p-5 outline-none transition-colors duration-300 hover:border-night-line hover:bg-night-soft focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night sm:p-6 ${
          card.larger ? "sm:col-span-2 sm:row-span-2" : ""
        }`}
        aria-label={card.headline}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-accent-indigo/10 opacity-60 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
        />

        <div className="relative flex flex-1 flex-col">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-night-line bg-night text-accent-lime">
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
              <span className="ml-auto inline-flex items-center gap-1 rounded-lg border border-accent-lime/30 bg-accent-lime/10 px-2.5 py-1.5 text-xs font-medium text-accent-lime transition-colors group-hover:bg-accent-lime/20">
                Try it
                <ArrowRightIcon className="h-3 w-3" />
              </span>
            </div>
          )}
        </div>
      </motion.a>
    </motion.div>
  );
}

export default function FeatureBento() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="relative isolate overflow-hidden px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="landing-grid absolute inset-0 opacity-[0.14]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_0%] from-accent-indigo/15 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <div className="mb-12 sm:mb-16">
          <SectionHeading
            id="features-heading"
            eyebrow="What you get"
            title="Built for the full study workflow"
            description="From raw notes to finished, submit-ready work — powered by agents that handle the hard parts."
          />
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="mx-auto grid max-w-7xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((card) => (
            <FeatureCard key={card.id} card={card} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
