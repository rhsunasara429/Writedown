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
      {/* Atmospheric gradient orbs — decoration only (DESIGN.md) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="landing-orb orb-rose -left-24 top-10 h-64 w-64 opacity-45 sm:h-80 sm:w-80" />
        <div className="landing-orb orb-sky -right-20 bottom-0 h-64 w-64 opacity-45 sm:h-80 sm:w-80" />
      </div>
      <Reveal className="relative mx-auto max-w-3xl text-center">
        <h2
          id="final-cta-heading"
          className="text-balance font-display text-[clamp(2rem,5.5vw,3.5rem)] font-light leading-[1.08] tracking-tight text-soft-white"
        >
          Build it once. Use it all term.
        </h2>

        <p className="mx-auto mt-6 max-w-[38ch] text-pretty text-base leading-relaxed text-night-muted sm:text-lg">
          Choose a skill, add your instructions, and give your agent its first task.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            href="/studio"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-lime px-7 py-4 text-sm font-semibold text-night outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
          >
            Build your first agent
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-night-line bg-night-soft/40 px-7 py-3.5 text-sm font-medium text-night-muted outline-none transition-colors hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
          >
            Sign in
          </Link>
        </div>

        <p className="mt-8 text-xs uppercase leading-none tracking-[0.2em] text-night-muted">
          Completely free during beta · No card · No API key
        </p>
      </Reveal>
    </section>
  );
}