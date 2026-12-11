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
    accent: "text-primary",
    tile: "border-hairline bg-surface-card",
  },
  {
    icon: ReportIcon,
    title: "Reports",
    body: "Structured drafts for labs and write-ups.",
    accent: "text-primary",
    tile: "border-hairline bg-surface-card",
  },
  {
    icon: GraduationCapIcon,
    title: "Study",
    body: "Explanations and review built from your material.",
    accent: "text-primary",
    tile: "border-hairline bg-surface-card",
  },
  {
    icon: WebResearchIcon,
    title: "Research",
    body: "Source-linked summaries for your brief.",
    accent: "text-primary",
    tile: "border-hairline bg-surface-card",
  },
] as const;

export default function Idea() {
  return (
    <section
      id="idea"
      aria-labelledby="idea-heading"
      className="relative isolate overflow-hidden bg-canvas-soft px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <Reveal>
            <div>
              <SectionHeading
                id="idea-heading"
                eyebrow="The idea"
                title="Stop starting from a blank chat box."
                align="left"
                tone="light"
              />
              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-body sm:text-lg">
                Your courses repeat: weekly presentations, lab reports, revision, research briefs. Build an agent once — with your instructions and files — and reuse it for the next task.
              </p>
              <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-body">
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
                    className={`group rounded-xl border ${need.tile} p-6 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-hairline-strong hover:shadow-[0_4px_16px_rgba(12,10,9,0.04)] motion-reduce:hover:translate-y-0`}
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-surface-strong ${need.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <p className="mt-4 font-display text-base font-semibold leading-snug text-ink">
                      {need.title}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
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
