import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import {
  AgentFactoryIcon,
  ArrowRightIcon,
  CheckIcon,
  NotesIcon,
  PencilIcon,
  SendIcon,
} from "@/components/Icons";

type Step = {
  number: string;
  title: string;
  body: string;
  icon: React.ComponentType<{ className?: string }>;
};

const STEPS: Step[] = [
  {
    number: "01",
    title: "Choose a skill",
    body: "Start with one of the skills available on WriteDown.",
    icon: AgentFactoryIcon,
  },
  {
    number: "02",
    title: "Describe what you need",
    body: "Explain what you want your agent to do in your own words.",
    icon: NotesIcon,
  },
  {
    number: "03",
    title: "Customize your agent",
    body: "Personalize its instructions, preferences, and behaviour.",
    icon: PencilIcon,
  },
  {
    number: "04",
    title: "Give it a task",
    body: "Whenever you need help, give your agent a task and let it work.",
    icon: SendIcon,
  },
  {
    number: "05",
    title: "Get your result",
    body: "Receive a ready-to-use output for your academic work.",
    icon: CheckIcon,
  },
] as const;

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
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
            title="From an idea to your own working agent."
            description="Five steps from picking a skill to a finished output you can use."
          />
        </Reveal>

        <div className="relative mt-14 lg:mt-20">
          {/* Rail behind the step numbers (desktop) */}
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-6 hidden h-px bg-night-line [mask-image:linear-gradient(to_right,black_0%,black_86%,transparent_100%)] lg:block"
          />

          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5" role="list">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isLast = index === STEPS.length - 1;

              return (
                <li key={step.number} className="relative flex h-full flex-col">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute top-12 bottom-[-1.5rem] left-6 w-px bg-night-line/50 sm:hidden"
                    />
                  )}

                  <Reveal delay={index * 0.06} className="flex h-full flex-col">
                    <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-night-line bg-night font-display text-sm font-bold tracking-tight text-accent-lime">
                      {step.number}
                    </span>

                    <div className="mt-5 flex flex-1 flex-col rounded-2xl border border-night-line/50 bg-night-soft/40 p-5 transition-[transform,border-color,background-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-night-line/80 hover:bg-night-soft/60 motion-reduce:hover:translate-y-0">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-night-line bg-night text-night-muted">
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="mt-4 font-display text-base font-semibold leading-snug tracking-tight text-soft-white">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-night-muted">
                        {step.body}
                      </p>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>

        <Reveal delay={0.1} className="mt-12 flex justify-center lg:mt-16">
          <Link
            href="/studio"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-lime px-7 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:brightness-105 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
          >
            Build Your First Agent
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
