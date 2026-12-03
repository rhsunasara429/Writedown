import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import {
  ArrowRightIcon,
  GraduationCapIcon,
  ReportIcon,
  SlidesIcon,
  WebResearchIcon,
} from "@/components/Icons";

type Skill = {
  id: string;
  name: string;
  description: string;
  sampleTask: string;
  outputBadge: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  tile: string;
  glow: string;
  visual: "slides" | "report" | "study" | "research";
};

const SKILLS: Skill[] = [
  {
    id: "ppt-builder",
    name: "PPT Builder",
    description: "Notes and briefs become a PPTX deck with speaker notes.",
    sampleTask: "Turn these lecture notes into a concise seminar deck.",
    outputBadge: "PPTX",
    icon: SlidesIcon,
    accent: "text-accent-lime",
    tile: "border-accent-lime/30 bg-accent-lime/10",
    glow: "group-hover:shadow-[0_28px_60px_-34px_rgba(215,247,91,0.45)]",
    visual: "slides",
  },
  {
    id: "report-builder",
    name: "Report Builder",
    description: "Your material becomes a structured DOCX report.",
    sampleTask: "Draft a structured lab report on enzyme kinetics.",
    outputBadge: "DOCX",
    icon: ReportIcon,
    accent: "text-accent-indigo",
    tile: "border-accent-indigo/30 bg-accent-indigo/10",
    glow: "group-hover:shadow-[0_28px_60px_-34px_rgba(124,109,255,0.45)]",
    visual: "report",
  },
  {
    id: "study-assistant",
    name: "Study Assistant",
    description: "Your notes become explanations and study guidance in chat.",
    sampleTask: "Explain the Krebs cycle like I'm revising for an exam.",
    outputBadge: "Chat",
    icon: GraduationCapIcon,
    accent: "text-sky",
    tile: "border-sky/30 bg-sky/10",
    glow: "group-hover:shadow-[0_28px_60px_-34px_rgba(188,216,255,0.4)]",
    visual: "study",
  },
  {
    id: "research-assistant",
    name: "Research Assistant",
    description: "A question becomes a source-linked summary from the web.",
    sampleTask: "Find current sources on renewable energy storage.",
    outputBadge: "Sources",
    icon: WebResearchIcon,
    accent: "text-accent-coral",
    tile: "border-accent-coral/30 bg-accent-coral/10",
    glow: "group-hover:shadow-[0_28px_60px_-34px_rgba(255,122,89,0.4)]",
    visual: "research",
  },
] as const;

/** Small abstract artwork so every skill card reads differently at a glance. */
function SkillVisual({ kind, accent }: { kind: Skill["visual"]; accent: string }) {
  if (kind === "slides") {
    return (
      <div aria-hidden="true" className="mt-6 flex h-20 items-center gap-2">
        <span className={`block h-14 w-24 rounded-lg border border-night-line/70 bg-night/50 p-2 ${accent}`}>
          <span className="block h-1.5 w-10 rounded-full bg-current opacity-80" />
          <span className="mt-2 block h-1 w-full rounded-full bg-current opacity-25" />
          <span className="mt-1 block h-1 w-3/4 rounded-full bg-current opacity-25" />
        </span>
        <span className="block h-10 w-16 rounded-lg border border-night-line/50 bg-night/30 p-2 opacity-70">
          <span className="block h-1 w-8 rounded-full bg-night-line" />
          <span className="mt-2 block h-1 w-full rounded-full bg-night-line" />
        </span>
      </div>
    );
  }

  if (kind === "report") {
    return (
      <div aria-hidden="true" className="mt-6 h-20">
        <span className="block h-14 w-28 rounded-lg border border-night-line/70 bg-night/50 p-2">
          <span className={`block h-1.5 w-12 rounded-full ${accent} bg-current opacity-70`} />
          <span className="mt-2 block h-1 w-full rounded-full bg-night-line" />
          <span className="mt-1.5 block h-1 w-full rounded-full bg-night-line" />
          <span className="mt-1.5 block h-1 w-2/3 rounded-full bg-night-line" />
        </span>
      </div>
    );
  }

  if (kind === "study") {
    return (
      <div aria-hidden="true" className="mt-6 flex h-20 items-center">
        <span className="block h-12 w-20 rotate-[-4deg] rounded-lg border border-night-line/50 bg-night/30" />
        <span
          className={`-ml-6 block h-14 w-24 rotate-[3deg] rounded-lg border border-sky/30 bg-night/60 p-2 ${accent}`}
        >
          <span className="block h-1.5 w-10 rounded-full bg-current opacity-70" />
          <span className="mt-2 block h-1 w-full rounded-full bg-current opacity-25" />
        </span>
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="mt-6 flex h-20 items-center">
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-accent-coral/30 bg-accent-coral/10">
        <span className="h-2.5 w-2.5 rounded-full bg-accent-coral" />
      </span>
      <span className="h-px w-10 bg-gradient-to-r from-accent-coral/50 to-accent-coral/20" />
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-accent-coral/30 bg-accent-coral/10">
        <span className="h-2.5 w-2.5 rounded-full bg-accent-coral/70" />
      </span>
      <span className="h-px w-10 bg-gradient-to-r from-accent-coral/20 to-accent-coral/50" />
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-accent-coral/30 bg-accent-coral/10">
        <span className="h-2.5 w-2.5 rounded-full bg-accent-coral/40" />
      </span>
    </div>
  );
}

function SkillCard({ skill }: { skill: Skill }) {
  const Icon = skill.icon;

  return (
    <article className="h-full">
      <Link
        href="/studio"
        className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-night-line/60 bg-night-soft/50 p-6 outline-none transition-[transform,border-color,background-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-night-line hover:bg-night-soft/80 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0 ${skill.glow}`}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-current to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-60 ${skill.accent}`}
        />

        <span
          className={`flex h-11 w-11 items-center justify-center rounded-xl border ${skill.tile} ${skill.accent}`}
        >
          <Icon className="h-5 w-5" />
        </span>

        <h3 className="mt-5 font-display text-lg font-semibold leading-snug tracking-tight text-soft-white">
          {skill.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-night-muted">
          {skill.description}
        </p>

        <SkillVisual kind={skill.visual} accent={skill.accent} />

        <div className="mt-4 flex items-center gap-2 border-t border-night-line/40 pt-4">
          <span className="inline-flex items-center rounded-full border border-night-line/50 bg-night/50 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-night-muted">
            {skill.outputBadge}
          </span>
          <span className="flex-1 text-[11px] italic text-night-muted/80">
            “{skill.sampleTask}”
          </span>
        </div>

        <span className="mt-auto flex items-center gap-2 border-t border-night-line/40 pt-5 text-xs font-semibold text-night-muted transition-colors group-hover:text-soft-white">
          Build a {skill.name.toLowerCase()} agent
          <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </Link>
    </article>
  );
}

export default function SkillsShowcase() {
  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <Reveal>
          <SectionHeading
            id="skills-heading"
            eyebrow="Skills"
            title="Four skills. Agents shaped around your work."
            description="Every agent starts with a skill. Choose one, add your instructions, and give it a task. You can change skills later."
          />
        </Reveal>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4 lg:gap-6">
          {SKILLS.map((skill, index) => (
            <Reveal key={skill.id} delay={index * 0.06} className="h-full">
              <SkillCard skill={skill} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}