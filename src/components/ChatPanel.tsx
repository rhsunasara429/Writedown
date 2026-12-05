"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ActiveAgentCreditEstimate } from "@/lib/credit-types";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";
import ArtifactCard from "./ArtifactCard";
import { CreditEstimate } from "./CreditTaskNotice";
import {
  ArrowUpIcon,
  LoaderIcon,
  NotesIcon,
  PaperclipIcon,
  PencilIcon,
  SparkleIcon,
  TrashIcon,
  UploadIcon,
} from "./Icons";

interface Props {
  agent: Agent;
  messages: ChatMessage[];
  uploads: UploadRecord[];
  sending: boolean;
  uploading: boolean;
  creditEstimate?: ActiveAgentCreditEstimate | null;
  onSend: (text: string) => Promise<void>;
  onUpload: (file: File) => Promise<void>;
  onEdit: () => void;
  onDelete: () => void;
}

export default function ChatPanel({
  agent,
  messages,
  uploads,
  sending,
  uploading,
  creditEstimate,
  onSend,
  onUpload,
  onEdit,
  onDelete,
}: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const suggestions = useMemo(() => {
    const items: string[] = [];
    if (uploads.length) items.push("Summarize my uploaded notes");
    if (agent.skills.includes("ppt")) items.push("Make a slide deck from my notes");
    if (agent.skills.includes("report")) items.push("Write a structured report on this topic");
    if (agent.skills.includes("web")) items.push("Research this topic with sources");
    if (agent.skills.includes("chat")) items.push("Explain this concept step by step");
    if (!items.length) {
      items.push(
        "Explain this concept step by step",
        "Summarize my notes",
        "Help me prepare for an exam"
      );
    }
    return items.slice(0, 3);
  }, [agent.skills, uploads.length]);

  async function submit() {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    await onSend(text);
  }

  function applySuggestion(value: string) {
    setInput(value);
    textareaRef.current?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line bg-surface/85 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-soft text-xl">
          {agent.emoji || "🤖"}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-ink">{agent.name}</h2>
          <p className="truncate text-xs text-muted">{agent.tagline}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) await onUpload(file);
              event.target.value = "";
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-surface-soft disabled:opacity-50 sm:px-3"
          >
            {uploading ? (
              <LoaderIcon className="h-4 w-4 text-primary" />
            ) : (
              <UploadIcon className="h-4 w-4 text-primary" />
            )}
            <span className="hidden sm:inline">{uploading ? "Reading…" : "Upload"}</span>
          </button>
          <button
            onClick={onEdit}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-surface-soft sm:px-3"
          >
            <PencilIcon className="h-4 w-4 text-muted" />
            <span className="hidden sm:inline">Edit</span>
          </button>
          <button
            onClick={onDelete}
            aria-label="Delete agent"
            title="Delete agent"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-danger/30 hover:bg-danger/8 hover:text-danger"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </header>

      {uploads.length > 0 && (
        <div className="border-b border-line bg-surface/60 px-4 py-2 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-center gap-2 overflow-x-auto">
            <span className="shrink-0 text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
              Context
            </span>
            {uploads.slice(0, 6).map((upload) => (
              <span
                key={upload.id}
                className="inline-flex max-w-52 shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-ink"
              >
                <NotesIcon className="h-3 w-3 shrink-0 text-primary" />
                <span className="truncate">{upload.filename}</span>
              </span>
            ))}
            {uploads.length > 6 && (
              <span className="shrink-0 rounded-full bg-surface-soft px-2.5 py-1 text-[11px] font-medium text-muted">
                +{uploads.length - 6} more
              </span>
            )}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
          {messages.length === 0 && !sending && (
            <div className="mt-8 text-center sm:mt-14">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-soft text-2xl">
                {agent.emoji || "🤖"}
              </div>
              <h2 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-ink">
                Start with {agent.name}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                {agent.tagline || "Ask a question, upload notes, or request a file."}
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => applySuggestion(suggestion)}
                    className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:border-primary/30 hover:bg-surface-soft"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-muted">
                <UploadIcon className="h-3.5 w-3.5" />
                Upload a PDF, Word doc, or notes to give {agent.name} context.
              </p>
            </div>
          )}

          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white shadow-sm sm:max-w-[75%]">
                  {message.content}
                </div>
              </div>
            ) : (
              <div key={message.id} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-base">
                  {agent.emoji || "🤖"}
                </span>
                <div className="min-w-0 max-w-[88%] sm:max-w-[80%]">
                  <div className="rounded-2xl rounded-tl-sm border border-line bg-surface px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-ink shadow-sm">
                    {message.content}
                    {Array.isArray(message.artifacts) &&
                      message.artifacts.map((artifact, index) => (
                        <ArtifactCard key={index} artifact={artifact} />
                      ))}
                  </div>
                </div>
              </div>
            )
          )}

          {sending && (
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-base">
                {agent.emoji || "🤖"}
              </span>
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-line bg-surface px-4 py-3 text-sm text-muted shadow-sm">
                <SparkleIcon className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-medium">{agent.name} is working</span>
                <span className="flex items-center gap-1">
                  <span className="animate-blink h-1 w-1 rounded-full bg-muted" />
                  <span
                    className="animate-blink h-1 w-1 rounded-full bg-muted"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="animate-blink h-1 w-1 rounded-full bg-muted"
                    style={{ animationDelay: "300ms" }}
                  />
                </span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-line bg-paper/80 px-4 py-4 backdrop-blur sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {creditEstimate && (
            <CreditEstimate
              estimatedCredits={creditEstimate.estimatedCredits}
              minCredits={creditEstimate.minCredits}
              maxCredits={creditEstimate.maxCredits}
              tasksRemaining={`~${creditEstimate.tasksRemaining.remaining.toLocaleString()} ${creditEstimate.tasksRemaining.unit} left`}
            />
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[0_18px_50px_-30px_rgba(16,16,24,0.5)] transition focus-within:border-primary/40 focus-within:ring-4 focus-within:ring-primary/10">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              aria-label="Upload notes"
              title="Upload notes"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-surface-soft hover:text-ink disabled:opacity-50"
            >
              {uploading ? (
                <LoaderIcon className="h-4 w-4" />
              ) : (
                <PaperclipIcon className="h-4 w-4" />
              )}
            </button>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submit();
                }
              }}
              rows={1}
              placeholder={`Message ${agent.name}…`}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2.5 text-sm leading-relaxed text-ink outline-none placeholder:text-muted/70"
            />
            <button
              onClick={() => void submit()}
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-40"
            >
              {sending ? <LoaderIcon className="h-4 w-4" /> : <ArrowUpIcon className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between px-1">
            <p className="text-[10px] text-muted">
              Enter to send · Shift + Enter for a new line
            </p>
            {uploading && (
              <p className="text-[10px] font-medium text-primary">Reading your file…</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
