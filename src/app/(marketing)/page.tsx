import SiteHeader from "@/components/landing/SiteHeader";
import SiteFooter from "@/components/landing/SiteFooter";
import SectionHeading from "@/components/landing/SectionHeading";
import { SparkleIcon } from "@/components/Icons";

export default function MarketingPage() {
  return (
    <>
      <SiteHeader />

      {/*
       * "Skip to content" target — the SiteHeader renders its own skip link
       * that points here. The pt-16 offsets the fixed header height.
       */}
      <main id="main" className="min-h-dvh pt-16" tabIndex={-1}>

        {/* ── Hero placeholder ─────────────────────────────────────────── */}
        {/*
         * This placeholder section is intentionally tall so scroll-testing
         * the sticky header works. Real hero content comes in the next prompt.
         */}
        <section
          aria-label="Hero — coming soon"
          className="relative flex min-h-[90dvh] flex-col items-center justify-center gap-8 overflow-hidden px-4 py-32 sm:py-40"
        >
          {/* Subtle grid backdrop */}
          <div
            className="landing-grid pointer-events-none absolute inset-0 opacity-50"
            aria-hidden="true"
          />
          {/* Radial vignette */}
          <div
            className="pointer-events-none absolute inset-0 bg-radial-[ellipse_at_top] from-accent-indigo/20 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-accent-lime">
              <SparkleIcon className="h-3.5 w-3.5" />
              Free to start · No credit card
            </div>

            <h1 className="font-display text-5xl font-bold leading-[1.1] tracking-tight text-soft-white sm:text-6xl lg:text-7xl">
              Notes in.{" "}
              <span className="text-accent-lime">Ready-to-submit</span> work
              out.
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-night-muted">
              Turn lecture notes into slide decks, reports, and study material
              with AI agents built for college students.
            </p>

            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <a
                href="/studio"
                className="rounded-xl bg-accent-lime px-6 py-3 text-base font-semibold text-night outline-none transition-all hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
              >
                Start free
              </a>
              <a
                href="#how-it-works"
                className="rounded-xl border border-night-line px-6 py-3 text-base font-medium text-night-muted outline-none transition-colors hover:border-night-muted hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
              >
                See how it works
              </a>
            </div>
          </div>
        </section>

        {/* ── Section stubs (anchor targets for scroll testing) ─────────── */}

        <section
          id="features"
          aria-labelledby="features-heading"
          className="border-t border-night-line/40 px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              id="features-heading"
              eyebrow="What you get"
              title="Everything you need to study smarter"
              description="Slide decks, reports, flashcards — all from the same paste. More sections coming soon."
            />
            <div className="mt-16 grid min-h-48 place-items-center rounded-2xl border border-dashed border-night-line/60 bg-night-soft text-night-muted">
              Features content — next prompt
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="hiw-heading"
          className="border-t border-night-line/40 px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              id="hiw-heading"
              eyebrow="How it works"
              title="Three steps to done"
              description="Paste notes, pick a format, download. That's it."
            />
            <div className="mt-16 grid min-h-48 place-items-center rounded-2xl border border-dashed border-night-line/60 bg-night-soft text-night-muted">
              How-it-works content — next prompt
            </div>
          </div>
        </section>

        <section
          id="templates"
          aria-labelledby="templates-heading"
          className="border-t border-night-line/40 px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              id="templates-heading"
              eyebrow="Templates"
              title="Start with a proven format"
              description="Lab reports, APA essays, pitch decks — pick a template and go."
            />
            <div className="mt-16 grid min-h-48 place-items-center rounded-2xl border border-dashed border-night-line/60 bg-night-soft text-night-muted">
              Templates content — next prompt
            </div>
          </div>
        </section>

        <section
          id="pricing"
          aria-labelledby="pricing-heading"
          className="border-t border-night-line/40 px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              id="pricing-heading"
              eyebrow="Pricing"
              title="Free to start, affordable to grow"
              description="No credit card required. Upgrade when you're ready."
            />
            <div className="mt-16 grid min-h-48 place-items-center rounded-2xl border border-dashed border-night-line/60 bg-night-soft text-night-muted">
              Pricing content — next prompt
            </div>
          </div>
        </section>

        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-night-line/40 px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              id="faq-heading"
              eyebrow="FAQ"
              title="Questions? We've got answers."
            />
            <div className="mt-16 grid min-h-48 place-items-center rounded-2xl border border-dashed border-night-line/60 bg-night-soft text-night-muted">
              FAQ content — next prompt
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
