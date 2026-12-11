import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import { ArrowRightIcon, CheckIcon } from "@/components/Icons";

const INCLUDED = [
  "AI included",
  "No API key",
  "No credit card",
  "Private workspace when signed in",
] as const;

export default function Pricing() {
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="relative isolate overflow-hidden bg-surface-card px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <SectionHeading
            id="pricing-heading"
            tone="light"
            eyebrow="Pricing"
            title="Completely free during beta."
            description="Build and use your agents with no card, no trial timer, and no API key. If we introduce paid plans after beta, we&apos;ll announce them before anything changes."
          />
        </Reveal>

        <Reveal delay={0.06} className="mx-auto mt-14 max-w-4xl lg:mt-20">
          {/* pricing-tier-featured: surface-dark inversion with on-dark text */}
          <article className="relative overflow-hidden rounded-xl border border-hairline-strong bg-surface-dark p-6 text-center text-on-dark sm:p-10">
            <div
              aria-hidden="true"
              className="landing-orb orb-lavender -left-24 -top-24 h-64 w-64 opacity-50"
            />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-on-dark">
                Beta
              </span>

              <p className="mt-7 flex items-baseline justify-center gap-2.5">
                <span className="sr-only">Price:</span>
                <span className="font-display text-6xl font-light leading-none tracking-tight text-on-dark sm:text-7xl">
                  ₹0
                </span>
                <span className="text-sm text-on-dark-soft">
                  during beta
                </span>
              </p>

              <ul className="mt-8 flex flex-wrap justify-center gap-2.5" role="list">
                {INCLUDED.map((item) => (
                  <li
                    key={item}
                    className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-on-dark/90"
                  >
                    <CheckIcon className="h-3.5 w-3.5 shrink-0 text-on-dark-soft" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-9">
                <Link
                  href="/studio"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-on-dark px-7 py-3.5 text-sm font-semibold text-surface-dark outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-hairline focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-surface-dark motion-reduce:hover:translate-y-0"
                >
                  Build your first agent
                  <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>

              <p className="mx-auto mt-7 max-w-md text-xs leading-relaxed text-on-dark-soft">
                Beta pricing is temporary. No charge today; we&apos;ll give notice before any change.
              </p>
            </div>
          </article>
        </Reveal>
      </div>
    </section>
  );
}
