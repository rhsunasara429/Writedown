import Link from "next/link";
import { ArrowRightIcon } from "@/components/Icons";

const TRUST_ITEMS = [
  "No API key",
  "No credit card",
  "Private workspace",
] as const;

export default function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden px-4 pb-16 pt-24 sm:px-6 sm:pt-28 lg:px-8 lg:pb-24 lg:pt-32"
    >
      {/* ── Backdrop ─────────────────────────────────────────────────────── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.2] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(124,109,255,0.2),transparent)]" />
        <div className="absolute -left-32 top-0 h-[440px] w-[440px] rounded-full bg-accent-indigo/10 blur-[120px]" />
        <div className="absolute -right-24 top-1/4 h-[380px] w-[380px] rounded-full bg-accent-lime/[0.07] blur-[110px]" />
      </div>

      <div className="mx-auto grid w-full max-w-7xl gap-12 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] xl:items-end xl:gap-16">
        {/* ── Headline ───────────────────────────────────────────────────── */}
        <div>
          <p className="animate-fade-up [animation-delay:40ms] inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-night-muted sm:text-[11px] sm:tracking-[0.18em]">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-lime shadow-[0_0_12px_rgba(215,247,91,0.8)]" />
            AI study studio
            <span className="text-night-line">/</span>
            <span className="text-accent-lime">Free while in beta</span>
          </p>

          <h1
            id="hero-heading"
            className="animate-rise mt-6 font-display text-[clamp(2.35rem,8.8vw,3.5rem)] font-bold leading-[0.96] tracking-[-0.04em] text-soft-white sm:text-[clamp(3.25rem,7.4vw,4.5rem)] md:text-[clamp(4rem,7vw,4.75rem)] lg:text-[clamp(4rem,6.2vw,5.5rem)]"
          >
            <span className="block">Notes in.</span>
            <span className="block whitespace-nowrap text-accent-lime">
              Ready-to-submit
            </span>
            <span className="block">work out.</span>
          </h1>
        </div>

        {/* ── Support + actions ──────────────────────────────────────────── */}
        <div className="animate-fade-up [animation-delay:120ms] xl:border-l xl:border-accent-lime/20 xl:pl-10">
          <p className="max-w-lg text-pretty text-base leading-relaxed text-night-muted sm:text-lg">
            Turn lecture notes and rough ideas into slide decks, reports, and
            researched answers with AI agents that finish the work — not just
            talk.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/studio"
              className="group inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent-lime px-6 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_26px_70px_-20px_rgba(215,247,91,0.55)] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
            >
              Start free
              <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#demo"
              className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-xl border border-night-line bg-night-soft/60 px-6 py-3.5 text-sm font-medium text-night-muted outline-none transition-colors hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
            >
              See it in action
            </a>
          </div>

          <p className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-night-muted">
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
      </div>
    </section>
  );
}
