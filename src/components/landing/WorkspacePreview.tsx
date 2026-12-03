import Link from "next/link";
import SectionHeading from "@/components/landing/SectionHeading";
import Reveal from "@/components/landing/Reveal";
import Brand from "@/components/Brand";
import {
  ArrowRightIcon,
  ClockIcon,
  HomeIcon,
  NotesIcon,
  PlusIcon,
  SparkleIcon,
} from "@/components/Icons";

const AGENTS = [
  {
    emoji: "📊",
    name: "Slide Smith",
    tagline: "Turns lecture notes into clean decks.",
    skill: "PPTX",
    accent: "text-accent-lime",
    instructions: "Formal tone, speaker notes, concise structure",
    recentTask: "DBMS Normalization deck · Today",
  },
  {
    emoji: "📝",
    name: "Report Writer",
    tagline: "Drafts assignments without the blank page.",
    skill: "DOCX",
    accent: "text-accent-indigo",
    instructions: "Formal academic tone, structured sections, citations inline",
    recentTask: "Enzyme kinetics lab report · Yesterday",
  },
  {
    emoji: "🎓",
    name: "Study Coach",
    tagline: "Explains topics and reviews your material in chat.",
    skill: "Chat",
    accent: "text-sky",
    instructions: "Clear explanations, step-by-step breakdowns, exam-focused",
    recentTask: "Krebs cycle revision · Mon",
  },
  {
    emoji: "🔬",
    name: "Research Scout",
    tagline: "Finds current sources and summarizes them with links.",
    skill: "Web",
    accent: "text-accent-coral",
    instructions: "Source-linked summaries, recent sources, key takeaways",
    recentTask: "Renewable energy storage · Last week",
  },
] as const;

const NAV = [
  { label: "Home", icon: HomeIcon, active: true },
  { label: "My agents", icon: ClockIcon, active: false },
  { label: "Files", icon: NotesIcon, active: false },
] as const;

export default function WorkspacePreview() {
  return (
    <section
      id="workspace"
      aria-labelledby="workspace-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_70%_0%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <Reveal>
          <SectionHeading
            id="workspace-heading"
            eyebrow="Workspace"
            title="A workspace that remembers how you work."
            description="See your agents, their instructions, the files you've given them, and the work they've produced."
          />
        </Reveal>

        <Reveal delay={0.08} className="mt-14 lg:mt-20">
          <div
            role="img"
            aria-label="Illustration of the Writedown workspace: a sidebar with your agents beside a panel where you describe a new agent and open the agents you already built."
            className="overflow-hidden rounded-3xl border border-night-line/70 bg-night-soft/50 p-2.5 shadow-[0_40px_120px_-60px_rgba(0,0,0,0.9)] sm:p-3"
          >
            <div aria-hidden="true" className="grid gap-3 lg:grid-cols-[236px_1fr]">
              {/* ── Sidebar ─────────────────────────────────────────────── */}
              <aside className="hidden flex-col rounded-2xl border border-night-line/60 bg-night/70 p-3.5 lg:flex">
                <div className="flex items-center justify-between">
                  <Brand markClassName="h-7 w-7" wordmarkClassName="text-soft-white" />
                  <span className="rounded-full border border-night-line bg-night px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-night-muted">
                    Beta
                  </span>
                </div>

                <span className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-accent-lime px-3 py-2.5 text-xs font-semibold text-night">
                  <PlusIcon className="h-3.5 w-3.5" />
                  New agent
                </span>

                <nav className="mt-4 space-y-1">
                  {NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <span
                        key={item.label}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                          item.active
                            ? "bg-accent-indigo/15 font-semibold text-accent-indigo"
                            : "text-night-muted"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-3.5 w-3.5" />
                          {item.label}
                        </span>
                        {item.label === "My agents" && (
                          <span className="rounded-full bg-night-soft px-1.5 py-0.5 text-[10px] font-semibold text-night-muted">
                            {AGENTS.length}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </nav>

                <p className="mt-5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-night-muted">
                  Your agents
                </p>

                <ul className="mt-2 space-y-0.5" role="list">
                  {AGENTS.map((agent) => (
                    <li
                      key={agent.name}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-night-muted"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-night-soft text-base">
                        {agent.emoji}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-soft-white">
                          {agent.name}
                        </span>
                        <span className="block truncate text-[10px]">{agent.skill}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </aside>

              {/* ── Main panel ───────────────────────────────────────────── */}
              <div className="rounded-2xl border border-night-line/60 bg-night/40 p-4 sm:p-6">
                {/* Mobile nav strip */}
                <div className="mb-4 flex gap-2 lg:hidden">
                  {NAV.map((item) => (
                    <span
                      key={item.label}
                      className={`rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                        item.active
                          ? "border-accent-indigo/30 bg-accent-indigo/10 text-accent-indigo"
                          : "border-night-line text-night-muted"
                      }`}
                    >
                      {item.label}
                    </span>
                  ))}
                </div>

                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-night-muted">
                  Your workspace
                </p>
                <p className="mt-1.5 font-display text-xl font-bold tracking-[-0.03em] text-soft-white sm:text-2xl">
                  What are we making today?
                </p>

                {/* Composer */}
                <div className="mt-5 rounded-2xl border border-night-line/70 bg-night/70 p-3.5">
                  <div className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-indigo/15 text-accent-indigo">
                      <SparkleIcon className="h-4 w-4" />
                    </span>
                    <p className="text-xs leading-relaxed text-night-muted">
                      Describe the agent you need. Writedown gives it a name,
                      instructions, and the skills to actually finish the work.
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-night-line/50 pt-3">
                    <span className="hidden text-[11px] text-night-muted sm:block">
                      e.g. An agent that turns my DBMS notes into a deck with speaker notes.
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent-indigo px-3 py-1.5 text-[11px] font-semibold text-white">
                      Build agent
                      <ArrowRightIcon className="h-3 w-3" />
                    </span>
                  </div>
                </div>

                {/* Agent cards with instructions and recent task */}
                <p className="mt-6 font-display text-sm font-bold tracking-[-0.02em] text-soft-white">
                  Recent agents
                </p>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2" role="list">
                  {AGENTS.map((agent) => (
                    <li
                      key={agent.name}
                      className="rounded-2xl border border-night-line/60 bg-night-soft/40 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-night-soft text-lg">
                          {agent.emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-soft-white">
                            {agent.name}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-night-muted">
                            {agent.tagline}
                          </p>
                          <p className="mt-2 text-[10px] leading-relaxed text-night-muted/80">
                            <span className="font-semibold text-soft-white/60">Instructions:</span>{" "}
                            {agent.instructions}
                          </p>
                          <p className="mt-2 text-[10px] leading-relaxed text-night-muted/80">
                            <span className="font-semibold text-soft-white/60">Last run:</span>{" "}
                            {agent.recentTask}
                          </p>
                          <span
                            className={`mt-3 inline-flex rounded-full border border-night-line bg-night px-2 py-0.5 text-[10px] font-semibold ${agent.accent}`}
                          >
                            {agent.skill}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-night-muted">
            Preview of the Writedown workspace.
          </p>
        </Reveal>

        <Reveal delay={0.12} className="mt-10 flex justify-center">
          <Link
            href="/studio"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-night-line bg-night-soft/40 px-6 py-3.5 text-sm font-semibold text-soft-white outline-none transition-colors hover:border-night-muted/60 hover:bg-night-soft/70 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
          >
            Open the studio
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        {/* Privacy nuance for guest vs signed-in */}
        <Reveal delay={0.14} className="mt-6 text-center text-xs text-night-muted max-w-2xl mx-auto">
          <p>
            Signed in? Your workspace is tied to your account. Using guest mode? It stays with this browser — sign in to keep it.
          </p>
        </Reveal>
      </div>
    </section>
  );
}