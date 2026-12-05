"use client";

import { useRef, useState } from "react";
import type { CreditBalanceResponse } from "@/lib/credit-types";
import type { Agent, PublicUser } from "@/lib/types";
import { SKILL_META } from "@/lib/types";
import CreditBalanceDisplay from "./CreditBalanceDisplay";
import {
  ArrowRightIcon,
  GlobeIcon,
  NotesIcon,
  PencilIcon,
  ReportIcon,
  SlidesIcon,
  SparkleIcon,
} from "./Icons";

interface Props {
  user: PublicUser;
  agents: Agent[];
  busy: boolean;
  error: string;
  creditBalance: CreditBalanceResponse | null;
  onOpenCredits?: () => void;
  onCreate: (description: string) => Promise<void>;
  onOpenAgent: (id: string) => void;
  onEditAgent: (agent: Agent) => void;
  onViewAllAgents: () => void;
}

const QUICK_ACTIONS = [
  {
    label: "Build slides",
    description: "Turn a topic or your notes into a clean slide deck.",
    icon: SlidesIcon,
    tone: "bg-sky text-[#101018]",
    prompt:
      "An agent that transforms my notes and topics into clean, well-structured PowerPoint presentations with speaker notes.",
  },
  {
    label: "Write a report",
    description: "Draft assignments, lab reports, and write-ups.",
    icon: ReportIcon,
    tone: "bg-coral/15 text-coral",
    prompt:
      "An agent that writes structured academic reports and assignments from my notes in a clear, formal tone.",
  },
  {
    label: "Research a topic",
    description: "Find current sources and turn them into study material.",
    icon: GlobeIcon,
    tone: "bg-primary-soft text-primary",
    prompt:
      "An agent that researches topics on the web, verifies sources, and turns the findings into concise summaries with links.",
  },
  {
    label: "Study a topic",
    description: "Get explanations and review from your material.",
    icon: NotesIcon,
    tone: "bg-lime text-[#101018]",
    prompt:
      "An agent that explains concepts from my notes, breaks down difficult topics, and helps me revise.",
  },
] as const;

const PROMPT_CHIPS = [
  {
    label: "Slide deck",
    prompt:
      "An agent that turns my lecture notes into a polished slide deck with a clear structure and speaker notes.",
  },
  {
    label: "Lab report",
    prompt:
      "An agent that writes a structured lab report from my notes with formal sections.",
  },
  {
    label: "Study guide",
    prompt:
      "An agent that creates concise study guides with key terms and explanations from my notes.",
  },
  {
    label: "Research brief",
    prompt:
      "An agent that researches a topic on the web and summarizes it with sources and key takeaways.",
  },
] as const;

const TEMPLATES = [
  {
    name: "Slide Smith",
    tagline: "Turns lecture notes into clean decks.",
    emoji: "📊",
    prompt:
      "An agent that turns my lecture notes into clean, professional slide decks with speaker notes and a consistent visual style.",
  },
  {
    name: "Report Writer",
    tagline: "Drafts assignments without the blank page.",
    emoji: "📝",
    prompt:
      "An agent that writes structured academic reports and assignments from my notes, with a formal tone and clear sections.",
  },
  {
    name: "Study Coach",
    tagline: "Explains topics and reviews your material in chat.",
    emoji: "🎓",
    prompt:
      "An agent that explains concepts from my notes, breaks down difficult topics, and helps me revise for exams.",
  },
] as const;

export default function Dashboard({
  user,
  agents,
  busy,
  error,
  creditBalance,
  onOpenCredits,
  onCreate,
  onOpenAgent,
  onEditAgent,
  onViewAllAgents,
}: Props) {
  const [prompt, setPrompt] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const firstName = user.name.split(/\s+/)[0] || "there";
  const recent = agents.slice(0, 3);

  function applyPrompt(value: string) {
    setPrompt(value);
    inputRef.current?.focus();
    inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function submit() {
    const trimmed = prompt.trim();
    if (!trimmed || busy || trimmed.length < 10) return;
    await onCreate(trimmed);
  }

  return (
    <div className="dot-grid relative flex-1 overflow-y-auto">
      <div className="pointer-events-none absolute -top-20 right-0 h-72 w-72 rounded-full bg-primary/10 blur-[100px]" />
      <div className="pointer-events-none absolute top-64 -left-20 h-72 w-72 rounded-full bg-lime/15 blur-[110px]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 lg:py-12">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
              Welcome back, {firstName}
            </p>
            <h1 className="mt-2 font-display text-[2.1rem] leading-[1.05] font-bold tracking-[-0.04em] sm:text-[2.6rem]">
              What are we making today?
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              Describe the study agent you need. Writedown gives it a name,
              instructions, and the skills to actually finish the work.
            </p>
          </div>
          <button
            onClick={onViewAllAgents}
            className="hidden items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-surface-soft sm:inline-flex"
          >
            {agents.length} {agents.length === 1 ? "agent" : "agents"}
            <ArrowRightIcon className="h-3.5 w-3.5 text-muted" />
          </button>
        </div>

        {creditBalance && (
          <div className="animate-fade-up mt-6">
            <CreditBalanceDisplay
              balance={creditBalance}
              onOpenDetails={onOpenCredits}
            />
          </div>
        )}

        <div className="animate-fade-up mt-7 rounded-3xl border border-line bg-surface p-2.5 shadow-[0_28px_70px_-42px_rgba(16,16,24,0.5)] focus-within:border-primary/40 focus-within:ring-4 focus-within:ring-primary/10">
          <div className="flex gap-3 p-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <SparkleIcon className="h-4 w-4" />
            </span>
            <textarea
              ref={inputRef}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submit();
                }
              }}
              rows={2}
              placeholder="e.g. An agent that turns my DBMS notes into a deck with speaker notes."
              className="min-h-16 w-full resize-none bg-transparent text-[15px] leading-relaxed text-ink outline-none placeholder:text-muted/70"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-3 pt-3 pb-1.5">
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  onClick={() => applyPrompt(chip.prompt)}
                  className="rounded-full border border-line bg-paper px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:border-primary/30 hover:text-ink"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => void submit()}
              disabled={busy || prompt.trim().length < 10}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
            >
              {busy ? "Designing…" : "Build agent"}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-3 text-center text-xs font-medium text-danger">{error}</p>
        )}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <PencilIcon className="h-3 w-3" />
          Everything is editable later — name, emoji, instructions, and skills.
        </p>

        <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.map((action, index) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                onClick={() => applyPrompt(action.prompt)}
                style={{ animationDelay: `${index * 45}ms` }}
                className="animate-fade-up group rounded-2xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_40px_-30px_rgba(16,16,24,0.5)]"
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${action.tone}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="mt-3 block text-sm font-bold text-ink">
                  {action.label}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted">
                  {action.description}
                </span>
              </button>
            );
          })}
        </div>

        {recent.length > 0 ? (
          <section className="mt-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-[-0.03em]">
                  Recent agents
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Jump back into a workspace or edit what it can do.
                </p>
              </div>
              <button
                onClick={onViewAllAgents}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-strong"
              >
                View all
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((agent) => (
                <div
                  key={agent.id}
                  className="group relative rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_40px_-30px_rgba(16,16,24,0.5)]"
                >
                  <button
                    onClick={() => onOpenAgent(agent.id)}
                    className="block w-full text-left"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-soft text-xl">
                      {agent.emoji || "🤖"}
                    </span>
                    <span className="mt-3 block truncate text-sm font-bold text-ink">
                      {agent.name}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-muted">
                      {agent.tagline}
                    </span>
                    <span className="mt-3 flex flex-wrap gap-1.5">
                      {agent.skills.slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-surface-soft px-2 py-0.5 text-[10px] font-semibold text-muted"
                        >
                          {SKILL_META[skill]?.short ?? skill}
                        </span>
                      ))}
                    </span>
                  </button>
                  <button
                    onClick={() => onEditAgent(agent)}
                    aria-label={`Edit ${agent.name}`}
                    className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted opacity-0 transition group-hover:opacity-100 hover:text-ink"
                  >
                    <PencilIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="mt-10">
            <div>
              <h2 className="font-display text-xl font-bold tracking-[-0.03em]">
                Or start with a template
              </h2>
              <p className="mt-1 text-xs text-muted">
                Pick a starting point, then make it yours.
              </p>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {TEMPLATES.map((template) => (
                <button
                  key={template.name}
                  onClick={() => applyPrompt(template.prompt)}
                  className="group rounded-2xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_40px_-30px_rgba(16,16,24,0.5)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-soft text-lg">
                      {template.emoji}
                    </span>
                    <span className="rounded-full bg-lime px-2 py-0.5 text-[9px] font-bold tracking-[0.1em] text-[#101018] uppercase">
                      Template
                    </span>
                  </div>
                  <span className="mt-3 block text-sm font-bold text-ink">
                    {template.name}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    {template.tagline}
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                    Use template
                    <ArrowRightIcon className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}