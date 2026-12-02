import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import { ArrowRightIcon, CheckIcon } from "@/components/Icons";

const INCLUDED = [
  "AI included",
  "No API key",
  "No credit card",
  "Private workspace",
] as const;

export default function Pricing() {
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_0%] from-accent-lime/[0.07] via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <Reveal>
          <SectionHeading
            id="pricing-heading"
            eyebrow="Pricing"
            title="Your academic agents shouldn’t come with a price tag."
            description="WriteDown is completely free for students. Build and use your personalized academic agents without a subscription fee."
          />
        </Reveal>

        <Reveal delay={0.06} className="mx-auto mt-14 max-w-4xl lg:mt-20">
          <article className="relative overflow-hidden rounded-3xl border border-accent-lime/25 bg-gradient-to-b from-accent-lime/[0.07] via-night-soft/70 to-night-soft/50 p-6 text-center shadow-[0_30px_90px_-50px_rgba(215,247,91,0.45)] sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-accent-lime/10 blur-3xl"
            />

            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-accent-lime">
                Free for students
              </span>

              <p className="mt-7 flex items-baseline justify-center gap-2.5">
                <span className="sr-only">Price:</span>
                <span className="font-display text-6xl font-bold leading-none tracking-tight text-soft-white sm:text-7xl">
                  $0
                </span>
                <span className="text-sm text-night-muted">
                  one plan, no subscription
                </span>
              </p>

              <ul className="mt-8 flex flex-wrap justify-center gap-2.5" role="list">
                {INCLUDED.map((item) => (
                  <li
                    key={item}
                    className="inline-flex items-center gap-2 rounded-full border border-night-line/70 bg-night/50 px-3.5 py-1.5 text-xs font-medium text-soft-white/90"
                  >
                    <CheckIcon className="h-3.5 w-3.5 shrink-0 text-accent-lime" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-9">
                <Link
                  href="/studio"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-lime px-7 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:brightness-105 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
                >
                  Build Your First Agent
                  <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>

              <p className="mx-auto mt-7 max-w-md text-xs leading-relaxed text-night-muted">
                Free while in beta. Fair use applies so the studio stays fast for
                everyone.
              </p>
            </div>
          </article>
        </Reveal>
      </div>
    </section>
  );
}
