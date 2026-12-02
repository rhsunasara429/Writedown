import SiteHeader from "@/components/landing/SiteHeader";
import SiteFooter from "@/components/landing/SiteFooter";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import Hero from "@/components/landing/Hero";
import Idea from "@/components/landing/Idea";
import SkillsShowcase from "@/components/landing/SkillsShowcase";
import HowItWorks from "@/components/landing/HowItWorks";
import WorkspacePreview from "@/components/landing/WorkspacePreview";
import Templates from "@/components/landing/Templates";
import Pricing from "@/components/landing/Pricing";
import FAQ from "@/components/landing/FAQ";
import FinalCTA from "@/components/landing/FinalCTA";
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
  description:
    "Build your own AI agents that handle your academic tasks. Choose a skill, customize how it works, and get useful academic outputs.",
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

        {/* ── The idea ─────────────────────────────────────────────────── */}
        <Idea />

        {/* ── Available skills ─────────────────────────────────────────── */}
        <SkillsShowcase />

        {/* ── How it works ──────────────────────────────────────────────── */}
        <HowItWorks />

        {/* ── Personal workspace ───────────────────────────────────────── */}
        <WorkspacePreview />

        {/* ── Templates ─────────────────────────────────────────────────── */}
        <Templates />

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

      <SiteFooter />
    </>
  );
}
