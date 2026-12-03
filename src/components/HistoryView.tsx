"use client";

import { useMemo, useState } from "react";
import type { Agent } from "@/lib/types";
import { SKILL_META } from "@/lib/types";
import {
  ArrowRightIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SparkleIcon,
  TrashIcon,
} from "./Icons";

interface Props {
  agents: Agent[];
  onCreate: () => void;
  onOpen: (id: string) => void;
  onEdit: (agent: Agent) => void;
  onDelete: (agent: Agent) => void;
}

function formatDate(value: number): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function HistoryView({
  agents,
  onCreate,
  onOpen,
  onEdit,
  onDelete,
}: Props) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return agents;
    return agents.filter((agent) => {
      const skills = agent.skills.map((skill) => SKILL_META[skill]?.label ?? skill);
      return [agent.name, agent.tagline, ...skills]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [agents, query]);

  return (
    <div className="dot-grid relative flex-1 overflow-y-auto">
      <div className="pointer-events-none absolute -top-24 right-10 h-64 w-64 rounded-full bg-primary/10 blur-[100px]" />
      <div className="relative z-10 mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 lg:py-10">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
              Workspace
            </p>
            <h1 className="mt-2 font-display text-[2rem] leading-tight font-bold tracking-[-0.04em]">
              Your agents
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Every study agent you have built, ready to reopen or edit.
            </p>
          </div>
          <button
            onClick={onCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-strong"
          >
            <PlusIcon className="h-4 w-4" />
            New agent
          </button>
        </div>

        {agents.length > 0 && (
          <div className="animate-fade-up mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search your agents…"
                className="w-full rounded-xl border border-line bg-surface py-2.5 pr-3.5 pl-10 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
              />
            </div>
            <p className="text-xs text-muted">
              {filtered.length} of {agents.length}{" "}
              {agents.length === 1 ? "agent" : "agents"}
            </p>
          </div>
        )}

        {agents.length === 0 ? (
          <div className="animate-fade-up mt-8 rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <SparkleIcon className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold tracking-[-0.03em]">
              Build your first agent
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              Describe what you need in plain English — a deck maker, a report
              writer, a study assistant — and Writedown handles the setup.
            </p>
            <button
              onClick={onCreate}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong"
            >
              <PlusIcon className="h-4 w-4" />
              Create an agent
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="text-sm font-semibold text-ink">No agents match “{query}”</p>
            <button
              onClick={() => setQuery("")}
              className="mt-2 text-xs font-semibold text-primary hover:text-primary-strong"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((agent) => (
              <div
                key={agent.id}
                className="group animate-fade-up relative rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_40px_-30px_rgba(16,16,24,0.5)]"
              >
                <button
                  onClick={() => onOpen(agent.id)}
                  className="block w-full text-left"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-soft text-xl">
                    {agent.emoji || "🤖"}
                  </span>
                  <span className="mt-3 block truncate pr-16 text-sm font-bold text-ink">
                    {agent.name}
                  </span>
                  <span className="mt-1 line-clamp-2 block min-h-8 text-xs leading-relaxed text-muted">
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
                  <span className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px]">
                    <span className="text-muted">Created {formatDate(agent.createdAt)}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      Open
                      <ArrowRightIcon className="h-3 w-3" />
                    </span>
                  </span>
                </button>

                <div className="absolute top-3 right-3 flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    onClick={() => onEdit(agent)}
                    aria-label={`Edit ${agent.name}`}
                    title="Edit agent"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:text-ink"
                  >
                    <PencilIcon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(agent)}
                    aria-label={`Delete ${agent.name}`}
                    title="Delete agent"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-danger/30 hover:bg-danger/8 hover:text-danger"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
