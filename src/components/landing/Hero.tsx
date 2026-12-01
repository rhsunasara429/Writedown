import Link from "next/link";
import {
  ArrowRightIcon,
  NotesIcon,
  ReportIcon,
  SlidesIcon,
  SparkleIcon,
} from "@/components/Icons";

const TRUST_ITEMS = [
  "No API key",
  "No credit card",
  "Private workspace",
] as const;

const OUTPUTS = [
  {
    icon: SlidesIcon,
    title: "DBMS Normalization",
    meta: "10 slides · speaker notes",
    badge: "PPTX",
    iconClass: "text-accent-lime",
    chipClass: "border-accent-lime/30 bg-accent-lime/10 text-accent-lime",
  },
  {
    icon: ReportIcon,
    title: "Enzyme kinetics",
    meta: "Lab report · APA format",
    badge: "DOCX",
    iconClass: "text-accent-indigo",
    chipClass: "border-accent-indigo/30 bg-accent-indigo/10 text-accent-indigo",
  },
] as const;

const NOTE_LINES = ["w-full", "w-11/12", "w-4/5", "w-2/3"] as const;

export default function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden px-4 pb-20 pt-16 sm:px-6 sm:pt-20 lg:px-8 lg:pb-28 lg:pt-24"
    >
      {/* ── Backdrop ─────────────────────────────────────────────────────── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.14] [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_72%)]" />
        <div className="absolute left-1/2 top-[-14rem] h-[520px] w-[min(1100px,115%)] -translate-x-1/2 rounded-full bg-accent-indigo/15 blur-[140px]" />
        <div className="absolute left-1/2 top-10 h-[320px] w-[520px] -translate-x-1/2 rounded-full bg-accent-lime/10 blur-[120px]" />
        <div className="absolute -left-24 top-1/3 h-[420px] w-[420px] rounded-full bg-accent-indigo/8 blur-[120px]" />
        <div className="absolute -right-24 top-1/4 h-[380px] w-[380px] rounded-full bg-accent-lime/6 blur-[110px]" />
      </div>

      <div className="mx-auto max-w-7xl">
        {/* ── Headline ───────────────────────────────────────────────────── */}
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-night-line/80 bg-night-soft/60 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted backdrop-blur sm:text-[11px]">
            <span aria-hidden="true" className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-accent-lime opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-lime" />
            </span>
            <span className="text-accent-lime">AI study studio</span>
            <span aria-hidden="true" className="h-3 w-px bg-night-line" />
            <span>Free while in beta</span>
          </p>

          <h1
            id="hero-heading"
            className="mt-7 font-display text-[clamp(2.6rem,9vw,4rem)] font-bold leading-[0.98] tracking-[-0.045em] text-soft-white sm:text-[clamp(3.5rem,7.5vw,5rem)] lg:text-[clamp(4rem,6vw,5.75rem)]"
          >
            <span className="block">Notes in.</span>
            <span className="block text-accent-lime [text-shadow:0_0_60px_rgba(215,247,91,0.25)]">
              Ready-to-submit
            </span>
            <span className="block">work out.</span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-pretty text-base leading-relaxed text-night-muted sm:text-lg lg:max-w-3xl">
            Turn lecture notes and rough ideas into slide decks, reports, and
            researched answers with AI agents that finish the work — not just
            talk.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/studio"
              className="group inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-accent-lime px-7 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.75)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_26px_70px_-20px_rgba(215,247,91,0.6)] focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:transition-colors motion-reduce:hover:translate-y-0"
            >
              Start free
              <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#demo"
              className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-xl border border-night-line bg-night-soft/40 px-7 py-3.5 text-sm font-medium text-soft-white outline-none backdrop-blur transition-colors hover:border-night-muted hover:bg-night-soft/70 hover:text-accent-lime focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
            >
              See it in action
            </a>
          </div>

          <p className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-night-muted">
            {TRUST_ITEMS.map((item, index) => (
              <span key={item} className="inline-flex items-center gap-3">
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className="h-1 w-1 rounded-full bg-night-line"
                  />
                )}
                {item}
              </span>
            ))}
          </p>
        </div>

        {/* ── Product preview (notes → finished work) ────────────────────── */}
        <div className="relative mx-auto mt-16 max-w-4xl sm:mt-20">
          <div
            aria-hidden="true"
            className="absolute inset-x-10 -bottom-8 top-10 -z-10 rounded-[2rem] bg-accent-indigo/20 blur-[80px]"
          />
          <div className="rounded-2xl border border-night-line bg-night-soft/70 p-3 shadow-2xl backdrop-blur-sm sm:p-5">
            <div className="mb-4 flex items-center gap-1.5 px-1">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-night-line" />
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-night-line" />
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-night-line" />
              <span className="ml-2 text-[11px] font-medium text-night-muted">
                studio · working session
              </span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-accent-lime/25 bg-accent-lime/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-lime">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent-lime motion-safe:animate-pulse" />
                Live
              </span>
            </div>

            <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr] sm:gap-4">
              {/* Notes input */}
              <div className="rounded-xl border border-night-line/70 bg-night/50 p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-night-line bg-night text-night-muted">
                    <NotesIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-soft-white">
                      lecture-notes.pdf
                    </p>
                    <p className="text-[11px] text-night-muted">12 pages · rough</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {NOTE_LINES.map((w, i) => (
                    <span
                      key={w}
                      className={`block h-1.5 rounded-full ${
                        i === 1 ? "bg-accent-lime/50" : "bg-night-line"
                      } ${w}`}
                    />
                  ))}
                  <span className="block h-1.5 w-1/2 rounded-full bg-night-line" />
                </div>
              </div>

              {/* Connector */}
              <div className="flex items-center justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-accent-lime/30 bg-accent-lime/10 text-accent-lime shadow-[0_0_24px_-4px_rgba(215,247,91,0.4)]">
                  <SparkleIcon className="h-4 w-4 rotate-90 sm:rotate-0" />
                </span>
              </div>

              {/* Finished outputs */}
              <div className="space-y-2.5">
                {OUTPUTS.map((o) => {
                  const Icon = o.icon;
                  return (
                    <div
                      key={o.title}
                      className="flex items-center gap-3 rounded-xl border border-night-line/70 bg-night/50 p-3"
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-night-line bg-night ${o.iconClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-soft-white">
                          {o.title}
                        </p>
                        <p className="truncate text-[11px] text-night-muted">
                          {o.meta}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${o.chipClass}`}
                      >
                        {o.badge}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
