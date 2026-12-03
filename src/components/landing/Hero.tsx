import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  SlidesIcon,
} from "@/components/Icons";

const TRUST_ITEMS = [
  "No API key",
  "No credit card",
  "Completely free during beta",
] as const;

const INSTRUCTIONS = ["Formal tone", "Speaker notes", "Concise"] as const;

const OUTPUT = {
  icon: SlidesIcon,
  title: "DBMS-Normalization.pptx",
  meta: "PPTX · speaker notes",
  accent: "text-accent-lime",
} as const;

export default function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden px-4 pb-20 pt-16 sm:px-6 sm:pt-20 lg:px-8 lg:pb-28 lg:pt-24"
    >
      {/* ── Backdrop ─────────────────────────────────────────────────────── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.14] [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_72%)]" />
        <div className="absolute left-1/2 top-[-16rem] h-[480px] w-[min(1000px,110%)] -translate-x-1/2 rounded-full bg-accent-indigo/12 blur-[140px]" />
        <div className="absolute left-1/2 top-16 h-[280px] w-[520px] max-w-full -translate-x-1/2 rounded-full bg-accent-lime/[0.07] blur-[120px]" />
      </div>

      <div className="mx-auto max-w-7xl">
        {/* ── Headline ───────────────────────────────────────────────────── */}
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-night-line/80 bg-night-soft/60 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-lime backdrop-blur sm:text-[11px]">
            <span aria-hidden="true" className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-accent-lime opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-lime" />
            </span>
            Completely free during beta
          </p>

          <h1
            id="hero-heading"
            className="mt-7 font-display text-[clamp(2.6rem,9vw,4rem)] font-bold leading-[0.98] tracking-[-0.045em] text-soft-white sm:text-[clamp(3.5rem,7.5vw,5rem)] lg:text-[clamp(4rem,6vw,5.75rem)]"
          >
            <span className="block">Your academic work.</span>
            <span className="block text-accent-lime [text-shadow:0_0_60px_rgba(215,247,91,0.22)]">
              Your AI agents.
            </span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-pretty text-base leading-relaxed text-night-muted sm:text-lg lg:max-w-3xl">
            Build reusable AI agents for presentations, reports, study, and research. Choose a skill, add your instructions, and give your agent a task — then use it again.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/studio"
              className="group inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-accent-lime px-7 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.75)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_26px_70px_-20px_rgba(215,247,91,0.6)] focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:transition-colors motion-reduce:hover:translate-y-0"
            >
              Build your first agent
              <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-xl border border-night-line bg-night-soft/40 px-7 py-3.5 text-sm font-medium text-soft-white outline-none backdrop-blur transition-colors hover:border-night-muted hover:bg-night-soft/70 hover:text-accent-lime focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
            >
              See how it works
            </a>
          </div>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-night-muted">
            {TRUST_ITEMS.map((item, index) => (
              <span key={item} className="inline-flex items-center gap-3">
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className="h-1 w-1 rounded-full bg-night-muted/50"
                  />
                )}
                {item}
              </span>
            ))}
          </p>
        </div>

        {/* ── Agent preview ──────────────────────────────────────────────── */}
        <div className="relative mx-auto mt-14 max-w-4xl sm:mt-18">
          <div
            aria-hidden="true"
            className="absolute inset-x-10 -bottom-8 top-10 -z-10 rounded-[2rem] bg-accent-indigo/15 blur-[80px]"
          />
          <div className="rounded-2xl border border-night-line bg-night-soft/60 p-4 shadow-2xl backdrop-blur-sm sm:p-6">
            <div className="flex items-center gap-3 border-b border-night-line/60 pb-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-night-soft text-xl">
                📊
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-soft-white">
                  Slide Smith
                </p>
                <p className="truncate text-[11px] text-night-muted">
                  Your presentation agent
                </p>
              </div>
              <div className="ml-auto hidden shrink-0 items-center gap-1.5 sm:flex">
                <span className="rounded-md border border-accent-lime/30 bg-accent-lime/10 px-2 py-0.5 text-[10px] font-semibold text-accent-lime">
                  PPT Builder
                </span>
                <span className="rounded-md border border-night-line/30 bg-night/30 px-2 py-0.5 text-[10px] font-semibold text-night-muted">
                  Reusable
                </span>
              </div>
            </div>

            {/* Attached file */}
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-night-line/50 bg-night/50 px-3 py-2.5">
              <SlidesIcon className="h-4 w-4 shrink-0 text-accent-lime" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted">
                  Attached
                </p>
                <p className="truncate text-sm font-medium text-soft-white">
                  lecture-07-dbms-normalization.pdf
                </p>
              </div>
              <span className="rounded-full border border-accent-lime/30 bg-accent-lime/10 px-2 py-0.5 text-[10px] font-semibold text-accent-lime">
                Attached
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted">
                Instructions
              </span>
              {INSTRUCTIONS.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-night-line bg-night/50 px-2.5 py-1 text-[11px] font-medium text-soft-white/85"
                >
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md border border-night-line/70 bg-night/70 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted">
                  You
                </p>
                <p className="mt-1 text-sm leading-relaxed text-soft-white">
                  Turn these notes into a deck for Thursday&apos; seminar.
                </p>
              </div>

              <div className="max-w-[88%] rounded-2xl rounded-bl-md border border-accent-lime/25 bg-accent-lime/[0.06] px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-lime">
                  Slide Smith
                </p>
                <p className="mt-1 text-sm leading-relaxed text-soft-white">
                  Done. I used your Lecture 7 notes and kept the normalization examples.
                </p>
                <ul className="mt-3 space-y-2" role="list">
                  <li
                    className="flex items-center gap-2.5 rounded-xl border border-night-line/70 bg-night/60 px-3 py-2"
                  >
                    <OUTPUT.icon className={`h-4 w-4 shrink-0 ${OUTPUT.accent}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-soft-white">
                        {OUTPUT.title}
                      </span>
                      <span className="block truncate text-[10px] text-night-muted">
                        {OUTPUT.meta}
                      </span>
                    </span>
                    <CheckIcon className="h-3.5 w-3.5 shrink-0 text-accent-lime" />
                  </li>
                </ul>
              </div>

              {/* Reuse strip */}
              <div className="flex items-center justify-between rounded-xl border border-night-line/50 bg-night/50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-soft-white">
                    Used 4 times
                  </span>
                  <span aria-hidden="true" className="h-3 w-px bg-night-line/50" />
                  <span className="text-xs text-night-muted">
                    Last run today
                  </span>
                </div>
                <button
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent-lime/10 px-3 py-1.5 text-xs font-semibold text-accent-lime transition-colors hover:bg-accent-lime/20"
                  type="button"
                >
                  <ArrowRightIcon className="h-3 w-3" />
                  Run again
                </button>
              </div>

              <p className="text-center text-xs text-night-muted">
                Same agent. Your instructions. Next task.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
