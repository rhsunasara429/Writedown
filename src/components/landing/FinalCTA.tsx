"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { ArrowRightIcon } from "@/components/Icons";

export default function FinalCTA() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="final-cta"
      aria-labelledby="final-cta-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 pt-24 sm:px-6 sm:pt-32 lg:px-8 lg:pt-40 pb-20 sm:pb-24"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_0%] from-accent-indigo/12 via-transparent to-transparent" />
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-[700px] w-[700px] rounded-full bg-accent-indigo/10 blur-[140px]" />
        <div className="absolute -bottom-20 right-1/2 -translate-x-1/2 h-[560px] w-[560px] rounded-full bg-accent-lime/[0.10] blur-[110px]" />
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[420px] rounded-full border border-accent-lime/15 bg-[radial-gradient(circle_at_30%_30%,rgba(215,247,91,0.12),transparent_60%)] shadow-[0_0_100px_-20px_rgba(215,247,91,0.25)] ${!reducedMotion ? "animate-landing-cta-float" : ""}`}
        />
      </div>

      <div className="mx-auto max-w-3xl text-center">
        <h2
          id="final-cta-heading"
          className="font-display text-[clamp(2rem,6vw,3.25rem)] font-bold leading-[1.1] tracking-tight text-soft-white sm:text-[3.75rem]"
        >
          <span className="block">Stop starting from a blank page.</span>
        </h2>

        <p className="mt-6 text-base leading-relaxed text-night-muted max-w-[34ch] mx-auto">
          Open the studio, drop in your notes, and let an agent finish the work
          — slide decks, reports, and research with sources.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            href="/studio"
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-accent-lime px-7 py-4 text-sm font-semibold text-night shadow-[0_20px_55px_-24px_rgba(215,247,91,0.75)] outline-none transition-all hover:-translate-y-0.5 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
          >
            Start free
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <a
            href="/login"
            className="inline-flex items-center justify-center rounded-xl border border-night-line bg-night-soft/40 px-7 py-3.5 text-sm font-medium text-night-muted outline-none transition-colors hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
          >
            Sign in
          </a>
        </div>

        <p className="mt-8 text-xs leading-none text-night-muted/60 uppercase tracking-[0.2em]">
          AI included &middot; No API key &middot; No credit card
        </p>
      </div>
    </section>
  );
}
