"use client";

import { useState } from "react";
import Modal from "./Modal";
import { ArrowRightIcon, LoaderIcon, PencilIcon, SparkleIcon } from "./Icons";

interface Props {
  open: boolean;
  busy: boolean;
  error: string;
  creditEstimate?: {
    estimatedCredits: number;
    minCredits: number;
    maxCredits: number;
  } | null;
  availableCredits?: number | null;
  onClose: () => void;
  onCreate: (description: string) => Promise<void>;
}

const EXAMPLES = [
  "Turns my DBMS notes into clean slides and quizzes me.",
  "Writes assignment reports in a simple academic tone.",
  "Solves PYQs and explains every answer step by step.",
  "Researches topics on the web and makes presentations.",
];

export default function CreateAgentModal({
  open,
  busy,
  error,
  creditEstimate,
  availableCredits,
  onClose,
  onCreate,
}: Props) {
  const [description, setDescription] = useState("");

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} className="max-w-xl">
      <div className="p-6 sm:p-7">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <SparkleIcon className="h-5 w-5" />
        </span>
        <h2
          id="create-agent-title"
          className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-ink"
        >
          Build a new agent
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Describe what it should do in plain English. We handle the name,
          instructions, and skills.
        </p>

        <textarea
          autoFocus
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={4}
          placeholder="Example: An agent that makes clean PPTs from my notes, adds speaker notes, and quizzes me before exams."
          className="mt-5 w-full resize-none rounded-xl border border-line bg-paper px-4 py-3 text-sm leading-relaxed text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
        />

        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              onClick={() => setDescription(example)}
              className="max-w-full truncate rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] text-muted transition hover:border-primary/30 hover:text-ink"
            >
              {example}
            </button>
          ))}
        </div>

        {creditEstimate && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-paper px-3.5 py-3">
            <SparkleIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              {creditEstimate.estimatedCredits > 0 ? (
                <>
                  <p className="text-xs font-semibold text-ink">
                    About {creditEstimate.estimatedCredits} credits to build your agent
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    {creditEstimate.minCredits}–{creditEstimate.maxCredits} depending on
                    the work
                    {availableCredits !== null && availableCredits !== undefined
                      ? ` · ${availableCredits.toLocaleString()} credits available`
                      : ""}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-ink">Agent creation is free</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    You will not be charged to create or edit agents.
                    {availableCredits !== null && availableCredits !== undefined
                      ? ` · ${availableCredits.toLocaleString()} credits available`
                      : ""}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-danger/20 bg-danger/8 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-line bg-paper px-3.5 py-3">
          <PencilIcon className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          <p className="text-[11px] leading-relaxed text-muted">
            Everything is editable later — name, emoji, tagline, instructions, and
            skills.
          </p>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void onCreate(description)}
            disabled={busy || description.trim().length < 10}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy ? (
              <>
                <LoaderIcon className="h-4 w-4" />
                Designing…
              </>
            ) : (
              <>
                Build my agent
                <ArrowRightIcon className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
