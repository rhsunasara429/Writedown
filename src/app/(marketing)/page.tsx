import SiteHeader from "@/components/landing/SiteHeader";
import SiteFooter from "@/components/landing/SiteFooter";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import Hero from "@/components/landing/Hero";
import FileStrip from "@/components/landing/FileStrip";
import ProductDemo from "@/components/landing/ProductDemo";
import FeatureBento from "@/components/landing/FeatureBento";
import HowItWorks from "@/components/landing/HowItWorks";
import Templates from "@/components/landing/Templates";
import Comparison from "@/components/landing/Comparison";
import Pricing from "@/components/landing/Pricing";
import FAQ from "@/components/landing/FAQ";
import FinalCTA from "@/components/landing/FinalCTA";
import StickyBottomCTA from "@/components/landing/StickyBottomCTA";
import { FAQ_ITEMS } from "@/lib/faq";

function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}

const softwareApplication = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Writedown",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

const faqPage = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export default function MarketingPage() {
  return (
    <>
      <JsonLd data={softwareApplication} />
      <JsonLd data={faqPage} />

      <SiteHeader />

      {/*
       * "Skip to content" target — the SiteHeader renders its own skip link
       * that points here. The pt-16 offsets the fixed header height.
       */}
      <main id="main" className="min-h-dvh pt-16" tabIndex={-1}>

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <Hero />

        {/* ── File / output strip ──────────────────────────────────────── */}
        <FileStrip />

        <ProductDemo />

        {/* ── Features ─────────────────────────────────────────────────── */}
        <FeatureBento />

        {/* ── How it works ──────────────────────────────────────────────── */}
        <HowItWorks />

        {/* ── Templates ─────────────────────────────────────────────────── */}
        <Templates />

        {/* ── Comparison ───────────────────────────────────────────────── */}
        <Comparison />

        {/* ── Pricing ──────────────────────────────────────────────────── */}
        <Pricing />

        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-night-line/40 px-4 py-24 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <Reveal>
              <SectionHeading
                id="faq-heading"
                eyebrow="FAQ"
                title="Questions? We've got answers."
              />
            </Reveal>
            <Reveal delay={0.06}>
              <FAQ />
            </Reveal>
          </div>
        </section>

        {/* ── Final CTA ──────────────────────────────────────────────────── */}
        <FinalCTA />
      </main>

      {/* Mobile sticky bottom CTA — hides on scroll up, when the footer is in view, or when dismissed */}
      <StickyBottomCTA />

      <SiteFooter />
    </>
  );
}
