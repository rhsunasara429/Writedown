"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import SectionHeading from "@/components/landing/SectionHeading";
import {
  FilePdfIcon,
  FileDocxIcon,
  FileTxtIcon,
  FileMdIcon,
  FilePptxIcon,
  GlobeIcon,
} from "@/components/Icons";

type ChipDef = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
};

type Step = {
  number: number;
  title: string;
  body: string;
  example?: string;
  chips?: ChipDef[];
};

const STEPS: Step[] = [
  {
    number: 1,
    title: "Describe the agent you need",
    body:
      "Say what you want in plain English — no prompt engineering needed. Writedown designs the agent's name, instructions, and skills from your request.",
    example: "“Make a 10-slide deck on DBMS normalization from my lecture notes.”",
  },
  {
    number: 2,
    title: "Upload your notes or start from a prompt",
    body:
      "Add PDF, Word, text, or Markdown files so the agent works from your material — or begin from a prompt if you don't have files yet.",
    chips: [
      { label: "PDF", icon: FilePdfIcon, accent: "#d7f75b" },
      { label: "DOCX", icon: FileDocxIcon, accent: "#d7f75b" },
      { label: "TXT", icon: FileTxtIcon, accent: "#d7f75b" },
      { label: "MD", icon: FileMdIcon, accent: "#d7f75b" },
    ],
  },
  {
    number: 3,
    title: "Download finished work",
    body:
      "Get PPTX decks with speaker notes, DOCX reports with structured sections, and researched answers with sources you can cite.",
    chips: [
      { label: "PPTX", icon: FilePptxIcon, accent: "#d7f75b" },
      { label: "DOCX", icon: FileDocxIcon, accent: "#7c6dff" },
      { label: "RESEARCH", icon: GlobeIcon, accent: "#ff7a59" },
    ],
  },
] as const;

const rowVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

const lineVariants: Variants = {
  hidden: { height: "0%" },
  visible: { height: "100%" },
};

function Chip({ label, icon: Icon, accent }: ChipDef) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-night/60 hover:border-night-line/60"
      style={{ borderColor: accent, color: accent }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

function StepRow({ step, index }: { step: Step; index: number }) {
  const reducedMotion = useReducedMotion();
  const isLast = index === STEPS.length - 1;

  return (
    <motion.div
      variants={rowVariants}
      initial={reducedMotion ? "visible" : "hidden"}
      animate={undefined}
      whileInView={!reducedMotion ? "visible" : undefined}
      viewport={{ once: true }}
      className={`relative flex items-start gap-8 px-4 py-12 lg:py-16 border-b border-night-line/40 ${
        isLast ? "border-b-0 pb-0" : ""
      }`}
    >
      <div className="flex-shrink-0 relative w-12 h-12 mt-0.5">
        <div
          className="z-10 relative w-12 h-12 rounded-full border border-night-line bg-night flex items-center justify-center text-sm font-bold text-soft-white"
        >
          {step.number}
        </div>
        {!isLast && (
          <motion.div
            variants={lineVariants}
            initial={reducedMotion ? "visible" : "hidden"}
            animate={undefined}
            whileInView={!reducedMotion ? "visible" : undefined}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="absolute left-1/2 top-[1.5rem] bottom-0 w-[0.5px] bg-accent-indigo/40 hidden lg:block"
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <h3 className="font-display font-semibold leading-tight text-soft-white">
          {step.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-night-muted">
          {step.body}
        </p>

        {step.example && (
          <div className="mt-4 rounded-lg border border-night-line/50 bg-night/40 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-night-muted/80">
              Example prompt
            </p>
            <p className="mt-1 text-sm leading-relaxed text-soft-white">
              {step.example}
            </p>
          </div>
        )}

        {step.chips && (
          <div className="mt-4 flex flex-wrap gap-2">
            {step.chips.map((chip) => (
              <Chip key={chip.label} {...chip} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <SectionHeading
          id="how-it-works-heading"
          eyebrow="How it works"
          title="Three steps to done"
          description="Describe what you need, add your material, download finished work."
        />

        <div className="mt-20 lg:mt-24">
          {STEPS.map((step, index) => (
            <StepRow key={step.number} step={step} index={index} />
          ))}
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-dots absolute inset-0 opacity-[0.10]" />
      </div>
    </section>
  );
}
