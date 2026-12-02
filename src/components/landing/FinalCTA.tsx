import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import { ArrowRightIcon } from "@/components/Icons";

export default function FinalCTA() {
  return (
    <section
      id="final-cta"
      aria-labelledby="final-cta-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 pb-20 pt-24 sm:px-6 sm:pb-24 sm:pt-28 lg:px-8 lg:pt-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_0%] from-accent-indigo/12 via-transparent to-transparent" />
        <div className="absolute left-1/2 top-0 h-[420px] w-[640px] max-w-full -translate-x-1/2 rounded-full bg-accent-lime/[0.07] blur-[140px]" />
      </div>

      <Reveal className="mx-auto max-w-3xl text-center">
        <h2
          id="final-cta-heading"
          className="text-balance font-display text-[clamp(2rem,5.5vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-soft-white"
        >
          Ready to build your first AI agent?
        </h2>

        <p className="mx-auto mt-6 max-w-[38ch] text-pretty text-base leading-relaxed text-night-muted sm:text-lg">
          Start with a skill, make it your own, and let it help with your
          academic work.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            href="/studio"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-lime px-7 py-4 text-sm font-semibold text-night shadow-[0_20px_55px_-24px_rgba(215,247,91,0.75)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_28px_80px_-20px_rgba(215,247,91,0.6)] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
          >
            Build Your First Agent
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-night-line bg-night-soft/40 px-7 py-3.5 text-sm font-medium text-night-muted outline-none transition-colors hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
          >
            Sign in
          </Link>
        </div>

        <p className="mt-8 text-xs uppercase leading-none tracking-[0.2em] text-night-muted">
          Free for students &middot; Your agents, your instructions, your
          workspace
        </p>
      </Reveal>
    </section>
  );
}
