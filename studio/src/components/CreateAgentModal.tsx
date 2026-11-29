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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-[#EAE8F5] bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-[#141422]">
        <h2 className="text-lg font-bold text-[#0F102B] dark:text-zinc-100">
          Describe your assistant
        </h2>
        <p className="mt-1 text-sm text-[#5D6075] dark:text-zinc-400">
          Plain language. We turn it into an agent with instructions and skills.
        </p>
        <textarea
          autoFocus
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={4}
          placeholder="Example: An agent that makes PPTs from my notes, in a clean style, with speaker notes."
          className="mt-4 w-full resize-none rounded-xl border border-[#E2E0F0] bg-[#FAF9FF] px-4 py-3 text-sm text-[#0F102B] outline-none focus:border-[#6D3DF6] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-violet-500"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              onClick={() => setDescription(example)}
              className="max-w-full truncate rounded-full border border-[#E8E6F3] bg-[#FAF9FF] px-2.5 py-1 text-[11px] text-[#5D6075] transition hover:border-[#C9BFF8] hover:text-[#5B32F0] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200"
            >
              {example}
            </button>
          ))}
        </div>
        {error && <p className="mt-3 text-xs text-red-500 dark:text-red-400">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-[#E2E0F0] px-4 py-2 text-sm font-medium text-[#4E5166] hover:bg-[#F6F5FC] dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            Cancel
          </button>
          <button
            onClick={() => void onCreate(description)}
            disabled={busy || description.trim().length < 10}
            className="rounded-xl bg-[#6D3DF6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5A2BE0] disabled:opacity-40"
          >
            {busy ? "Designing agent…" : "Build my agent"}
          </button>
        </div>
      </div>
    </div>
  );
}
