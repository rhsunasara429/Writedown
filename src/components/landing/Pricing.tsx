import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import {
  AgentFactoryIcon,
  AiIncludedIcon,
  ArrowRightIcon,
  CheckIcon,
  FileUploadIcon,
  GraduationCapIcon,
  KeyIcon,
  LockIcon,
  ReportIcon,
  SlidesIcon,
  SparkleIcon,
  WebResearchIcon,
} from "@/components/Icons";

const FEATURES = [
  { icon: AiIncludedIcon, text: "AI included, no API key required." },
  { icon: AgentFactoryIcon, text: "Build agents from plain English." },
  { icon: FileUploadIcon, text: "Upload PDF, Word, text, and Markdown." },
  { icon: SlidesIcon, text: "Export PPTX decks and DOCX reports." },
  { icon: WebResearchIcon, text: "Web research with sources." },
  { icon: LockIcon, text: "Private workspace with data export." },
  { icon: ReportIcon, text: "No credit card." },
] as const;

const WHY_FREE = [
  {
    icon: GraduationCapIcon,
    title: "Built for students",
    body: "Made for coursework and study, not enterprise sales pipelines.",
  },
  {
    icon: SparkleIcon,
    title: "AI included through the studio",
    body: "The studio provides the AI, so there is no key to set up before you start.",
  },
  {
    icon: KeyIcon,
    title: "Optional personal Gemini key",
    body: "Power users can add their own key in settings for extra capacity.",
  },
] as const;

export default function Pricing() {
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_0%] from-accent-lime/[0.08] via-transparent to-transparent" />
        <div className="absolute left-1/2 top-10 h-72 w-[560px] max-w-full -translate-x-1/2 rounded-full bg-accent-indigo/10 blur-[120px]" />
      </div>

      <div className="mx-auto max-w-7xl">
        <Reveal>
          <SectionHeading
            id="pricing-heading"
            eyebrow="Pricing"
            title="Free while it's in beta"
            description="One plan with everything included. No credit card, no trial timer, no upgrade prompt."
          />
        </Reveal>

        <Reveal
          delay={0.06}
          className="mx-auto mt-16 grid max-w-5xl gap-6 lg:mt-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start"
        >
          <article
            aria-labelledby="free-plan-heading"
            className="relative overflow-hidden rounded-3xl border border-accent-lime/30 bg-gradient-to-b from-accent-lime/[0.08] via-night-soft/80 to-night-soft/60 p-6 shadow-[0_30px_90px_-40px_rgba(215,247,91,0.35)] sm:p-8 lg:p-10"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-accent-lime/10 blur-3xl"
            />

            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3
                  id="free-plan-heading"
                  className="font-display text-xl font-semibold text-soft-white"
                >
                  Free
                </h3>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-accent-lime">
                  <SparkleIcon className="h-3 w-3" />
                  Beta
                </span>
              </div>

              <p className="mt-6 flex items-end gap-2">
                <span className="sr-only">Price:</span>
                <span className="font-display text-6xl font-bold leading-none tracking-tight text-soft-white">
                  $0
                </span>
                <span className="pb-1 text-sm text-night-muted">one plan</span>
              </p>

              <p className="mt-3 text-pretty text-sm leading-relaxed text-night-muted">
                Everything included while Writedown is in beta.
              </p>

              <ul className="mt-8 grid gap-3">
                {FEATURES.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <li key={feature.text} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-accent-lime/30 bg-accent-lime/10 text-accent-lime">
                        <CheckIcon className="h-3 w-3" />
                      </span>
                      <span className="flex items-start gap-2 text-sm leading-relaxed text-soft-white/90">
                        <Icon className="mt-0.5 hidden h-4 w-4 shrink-0 text-night-muted sm:block" />
                        {feature.text}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-8 rounded-xl border border-night-line/50 bg-night/40 px-4 py-3">
                <p className="text-xs leading-relaxed text-night-muted">
                  Free while in beta. Fair use applies so the studio stays fast
                  for everyone.
                </p>
              </div>

              <div className="mt-8 flex flex-col gap-3">
                <Link
                  href="/studio"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-lime px-6 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_26px_70px_-20px_rgba(215,247,91,0.55)] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
                >
                  Start free — open the studio
                  <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-night-line bg-night-soft/40 px-6 py-3 text-sm font-medium text-night-muted outline-none transition-colors hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
                >
                  Already have an account? Sign in
                </Link>
              </div>
            </div>
          </article>

          <aside
            aria-labelledby="why-free-heading"
            className="rounded-3xl border border-night-line/50 bg-night-soft/40 p-6 sm:p-8"
          >
            <h3
              id="why-free-heading"
              className="font-display text-lg font-semibold text-soft-white"
            >
              Why free?
            </h3>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-night-muted">
              Writedown is in beta and built for students, so the core studio is
              open while we learn what to build next.
            </p>

            <ul className="mt-6 space-y-5">
              {WHY_FREE.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-night-line bg-night text-accent-lime">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-soft-white">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-night-muted">
                        {item.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="mt-6 border-t border-night-line/40 pt-4 text-xs leading-relaxed text-night-muted">
              No credit card, no trial countdown. Fair use keeps the studio
              responsive for everyone.
            </p>
          </aside>
        </Reveal>
      </div>
    </section>
  );
}
