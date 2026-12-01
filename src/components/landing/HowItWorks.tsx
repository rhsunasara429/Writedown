import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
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

function Chip({ label, icon: Icon, accent }: ChipDef) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium"
      style={{ borderColor: accent, color: accent }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

function StepRow({ step, index }: { step: Step; index: number }) {
  const isLast = index === STEPS.length - 1;

  return (
    <div
      className={`relative flex items-start gap-6 px-1 py-12 sm:gap-8 sm:px-4 lg:py-16 ${
        isLast ? "pb-0" : "border-b border-night-line/40"
      }`}
    >
      <div className="relative mt-0.5 h-12 w-12 flex-shrink-0">
        <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-night-line bg-night text-sm font-bold text-soft-white">
          {step.number}
        </div>
        {!isLast && (
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-1/2 top-[1.5rem] hidden w-px bg-accent-indigo/40 lg:block"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="text-balance font-display font-semibold leading-tight text-soft-white">
          {step.title}
        </h3>
        <p className="mt-2 text-pretty text-sm leading-relaxed text-night-muted">
          {step.body}
        </p>

        {step.example && (
          <div className="mt-4 rounded-lg border border-night-line/50 bg-night/40 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-night-muted">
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
    </div>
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
        <Reveal>
          <SectionHeading
            id="how-it-works-heading"
            eyebrow="How it works"
            title="Three steps to done"
            description="Describe what you need, add your material, download finished work."
          />
        </Reveal>

        <div className="mt-12 sm:mt-16 lg:mt-24">
          {STEPS.map((step, index) => (
            <Reveal key={step.number} delay={index * 0.06}>
              <StepRow step={step} index={index} />
            </Reveal>
          ))}
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-dots absolute inset-0 opacity-[0.10]" />
      </div>
    </section>
  );
}
