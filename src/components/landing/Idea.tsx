import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import {
  GraduationCapIcon,
  ReportIcon,
  SlidesIcon,
  WebResearchIcon,
} from "@/components/Icons";

const NEEDS = [
  {
    icon: SlidesIcon,
    title: "Presentations",
    body: "Decks for classes, seminars, and assignments.",
    accent: "text-accent-lime",
    tile: "border-accent-lime/25 bg-accent-lime/[0.07]",
  },
  {
    icon: ReportIcon,
    title: "Reports",
    body: "Structured drafts for labs and write-ups.",
    accent: "text-accent-indigo",
    tile: "border-accent-indigo/25 bg-accent-indigo/[0.07]",
  },
  {
    icon: GraduationCapIcon,
    title: "Study",
    body: "Explanations and review built from your material.",
    accent: "text-sky",
    tile: "border-sky/25 bg-sky/[0.07]",
  },
  {
    icon: WebResearchIcon,
    title: "Research",
    body: "Source-linked summaries for your brief.",
    accent: "text-accent-coral",
    tile: "border-accent-coral/25 bg-accent-coral/[0.07]",
  },
] as const;

export default function Idea() {
  return (
    <section
      id="idea"
      aria-labelledby="idea-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-dots absolute inset-0 opacity-[0.10]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_25%_0%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <Reveal>
            <div>
              <SectionHeading
                id="idea-heading"
                eyebrow="The idea"
                title="Stop starting from a blank chat box."
                align="left"
              />
              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-night-muted sm:text-lg">
                Your courses repeat: weekly presentations, lab reports, revision, research briefs. Build an agent once — with your instructions and files — and reuse it for the next task.
              </p>
              <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-night-muted">
                A chatbot starts blank. An agent starts with your instructions.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <ul className="grid gap-3 sm:grid-cols-2" role="list">
              {NEEDS.map((need) => {
                const Icon = need.icon;
                return (
                  <li
                    key={need.title}
                    className={`group rounded-2xl border ${need.tile} p-5 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-night-line/60 motion-reduce:hover:translate-y-0`}
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border border-night-line/60 bg-night/60 ${need.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <p className="mt-4 font-display text-base font-semibold leading-snug text-soft-white">
                      {need.title}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-night-muted">
                      {need.body}
                    </p>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}