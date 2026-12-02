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
    title: "Prepare a presentation",
    body: "Decks for classes, assignments, and seminars.",
    accent: "text-accent-lime",
    tile: "border-accent-lime/25 bg-accent-lime/[0.07]",
  },
  {
    icon: ReportIcon,
    title: "Write a report",
    body: "Structured academic reports and write-ups.",
    accent: "text-accent-indigo",
    tile: "border-accent-indigo/25 bg-accent-indigo/[0.07]",
  },
  {
    icon: GraduationCapIcon,
    title: "Understand a topic",
    body: "Explanations that make difficult ideas click.",
    accent: "text-sky",
    tile: "border-sky/25 bg-sky/[0.07]",
  },
  {
    icon: WebResearchIcon,
    title: "Research something",
    body: "Current sources, summarised for your brief.",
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
                title="Don’t just use AI. Build an agent that works the way you want."
                align="left"
              />
              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-night-muted sm:text-lg">
                Every student has different academic needs. Sometimes you need
                help preparing a presentation. Sometimes you need to write a
                report, understand a difficult topic, or research something.
              </p>
              <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-night-muted">
                WriteDown helps you create personalized agents using available
                skills, so you can get help with the tasks that matter to you.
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
