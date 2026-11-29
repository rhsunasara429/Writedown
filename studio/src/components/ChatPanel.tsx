"use client";

import { useEffect, useRef, useState } from "react";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";
import ArtifactCard from "./ArtifactCard";
import { ArrowRightIcon, NotesIcon, SparkleIcon } from "./Icons";

interface Props {
  agent: Agent;
  messages: ChatMessage[];
  uploads: UploadRecord[];
  sending: boolean;
  uploading: boolean;
  onSend: (text: string) => Promise<void>;
  onUpload: (file: File) => Promise<void>;
  onDelete: () => void;
}

export default function ChatPanel({
  agent,
  messages,
  uploads,
  sending,
  uploading,
  onSend,
  onUpload,
  onDelete,
}: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function submit() {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    await onSend(text);
  }

  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-[#EFEFF6] bg-white/80 px-5 py-3.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#11111d]/80">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFEAFE] text-xl dark:bg-violet-500/20">
          {agent.emoji || "🤖"}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-[#0F102B] dark:text-white">
            {agent.name}
          </h2>
          <p className="truncate text-xs text-[#5D6075] dark:text-zinc-400">{agent.tagline}</p>
        </div>
        <div className="flex items-center gap-2 pr-12">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E4F2] bg-white px-3 py-1.5 text-xs font-medium text-[#2A2C42] transition hover:border-[#C9BFF8] hover:bg-[#FAF9FF] disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <NotesIcon className="h-3.5 w-3.5 text-[#6D3DF6] dark:text-violet-400" />
            <span>{uploading ? "Reading…" : "Upload notes"}</span>
          </button>
          <button
            onClick={onDelete}
            className="rounded-xl border border-[#EFEFF6] px-3 py-1.5 text-xs font-medium text-[#7A7D96] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-red-900 dark:hover:bg-red-950/30 dark:hover:text-red-400"
          >
            Delete
          </button>
        </div>
      </header>

      {uploads.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-[#EFEFF6] bg-white/50 px-5 py-2 dark:border-zinc-800/60 dark:bg-transparent">
          {uploads.slice(0, 6).map((upload) => (
            <span
              key={upload.id}
              className="max-w-52 truncate rounded-full border border-[#E8E5F8] bg-[#F3F0FF] px-2.5 py-0.5 text-[11px] font-medium text-[#5B32F0] dark:border-violet-500/20 dark:bg-violet-500/15 dark:text-violet-300"
            >
              {upload.filename}
            </span>
          ))}
          {uploads.length > 6 && (
            <span className="rounded-full bg-[#EFEAFE] px-2.5 py-0.5 text-[11px] font-medium text-[#5B32F0] dark:bg-violet-500/15 dark:text-violet-300">
              +{uploads.length - 6} more
            </span>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-5 py-6">
          {messages.length === 0 && !sending && (
            <div className="mt-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFEAFE] text-2xl dark:bg-violet-500/20">
                {agent.emoji || "🤖"}
              </div>
              <p className="mt-4 text-2xl font-bold text-[#0F102B] dark:text-white">
                Start working with {agent.name}
              </p>
              <p className="mt-2 text-sm text-[#5D6075] dark:text-zinc-400">
                Try “Make a 10-slide PPT on my uploaded notes” or upload a PDF first.
              </p>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={message.role === "user" ? "flex justify-end" : "flex justify-start"}
            >
              <div
                className={
                  message.role === "user"
                    ? "max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-[#6D3DF6] px-4 py-2.5 text-sm text-white shadow-xs"
                    : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-[#EAE8F5] bg-white px-4 py-3 text-sm text-[#1E2038] shadow-2xs dark:border-zinc-800 dark:bg-[#171726] dark:text-zinc-200"
                }
              >
                {message.content}
                {message.artifacts.map((artifact, index) => (
                  <ArtifactCard key={index} artifact={artifact} />
                ))}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#EAE8F5] bg-white px-4 py-3 text-sm text-[#5D6075] shadow-2xs dark:border-zinc-800 dark:bg-[#171726] dark:text-zinc-400">
                <SparkleIcon className="h-4 w-4 animate-pulse text-[#6D3DF6]" />
                <span className="animate-pulse">{agent.name} is working…</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-[#EAE8F5] bg-white p-2 pl-4 shadow-[0_10px_30px_-10px_rgba(91,50,240,0.12)] focus-within:border-[#C5B4FA] dark:border-zinc-800 dark:bg-[#171726] dark:shadow-none">
          <textarea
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
            className="max-h-40 min-h-10 flex-1 resize-y bg-transparent py-2 text-sm text-[#0F102B] outline-none placeholder:text-[#8E91A8] dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          <button
            onClick={() => void submit()}
            disabled={sending || !input.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#6D3DF6] px-4 text-sm font-semibold text-white transition hover:bg-[#5A2BE0] disabled:opacity-40"
          >
            <span>Send</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
