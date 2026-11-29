"use client";

import type { Agent } from "@/lib/types";

interface Props {
  agents: Agent[];
  activeId: string | null;
  loading: boolean;
  hasKey: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onSettings: () => void;
}

export default function AgentSidebar({
  agents,
  activeId,
  loading,
  hasKey,
  onSelect,
  onCreate,
  onSettings,
}: Props) {
  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950">
      <div className="border-b border-zinc-800 px-5 py-5">
        <h1 className="text-base font-semibold text-zinc-100">Agent Studio</h1>
        <p className="mt-1 text-xs text-zinc-500">Describe an agent. It builds itself.</p>
      </div>

      <div className="px-3 pt-3">
        <button
          onClick={onCreate}
          className="w-full rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
        >
          + New agent
        </button>
      </div>

      <nav className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {loading && <p className="px-2 py-3 text-xs text-zinc-600">Loading…</p>}
        {!loading && agents.length === 0 && (
          <p className="px-2 py-3 text-xs text-zinc-600">
            No agents yet. Create your first one.
          </p>
        )}
        {agents.map((agent) => (
          <button
            key={agent.id}
            onClick={() => onSelect(agent.id)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
              agent.id === activeId ? "bg-zinc-800/80" : "hover:bg-zinc-900"
            }`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-base">
              {agent.emoji}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm text-zinc-200">{agent.name}</span>
              <span className="block truncate text-[11px] text-zinc-500">
                {agent.tagline}
              </span>
            </span>
          </button>
        ))}
      </nav>

      <div className="border-t border-zinc-800 p-3">
        <button
          onClick={onSettings}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-zinc-400 hover:bg-zinc-900"
        >
          <span>Gemini API key</span>
          <span className={hasKey ? "text-emerald-400" : "text-amber-400"}>
            {hasKey ? "Connected" : "Missing"}
          </span>
        </button>
      </div>
    </aside>
  );
}
