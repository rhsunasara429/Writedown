"use client";

import { useState } from "react";

interface Props {
  open: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onCreate: (description: string) => Promise<void>;
}

const EXAMPLES = [
  "An agent that turns my DBMS notes into clean PPTs and quizzes me.",
  "An agent that writes assignment reports in a simple academic tone.",
  "An agent that solves PYQs and explains every answer step by step.",
  "An agent that researches topics on the web and makes presentations.",
];

export default function CreateAgentModal({ open, busy, error, onClose, onCreate }: Props) {
  const [description, setDescription] = useState("");

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
        <h2 className="text-lg font-semibold text-zinc-100">Describe your agent</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Plain language. We turn it into an agent with instructions and skills.
        </p>
        <textarea
          autoFocus
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={4}
          placeholder="Example: An agent that makes PPTs from my notes, in a clean dark style, with speaker notes."
          className="mt-4 w-full resize-none rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none focus:border-indigo-500"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              onClick={() => setDescription(example)}
              className="max-w-full truncate rounded-full border border-zinc-800 px-2.5 py-1 text-[11px] text-zinc-500 hover:border-zinc-600 hover:text-zinc-300"
            >
              {example}
            </button>
          ))}
        </div>
        {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-900"
          >
            Cancel
          </button>
          <button
            onClick={() => void onCreate(description)}
            disabled={busy || description.trim().length < 10}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            {busy ? "Designing agent…" : "Build my agent"}
          </button>
        </div>
      </div>
    </div>
  );
}
