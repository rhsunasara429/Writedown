import SiteHeader from "@/components/landing/SiteHeader";
import SiteFooter from "@/components/landing/SiteFooter";
import SectionHeading from "@/components/landing/SectionHeading";
import Hero from "@/components/landing/Hero";

export default function MarketingPage() {
  return (
    <>
      <SiteHeader />

      {/*
       * "Skip to content" target — the SiteHeader renders its own skip link
       * that points here. The pt-16 offsets the fixed header height.
       */}
      <main id="main" className="min-h-dvh pt-16" tabIndex={-1}>

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <Hero />

        {/*
         * Anchor target for the hero's "See it in action" CTA. The interactive
         * demo section replaces this marker in a later step.
         */}
        <div id="demo" aria-hidden="true" />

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
