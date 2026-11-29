"use client";

import { useEffect, useRef, useState } from "react";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";
import ArtifactCard from "./ArtifactCard";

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
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-zinc-800 px-5 py-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-xl">
          {agent.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-zinc-100">{agent.name}</h2>
          <p className="truncate text-xs text-zinc-400">{agent.tagline}</p>
        </div>
        <div className="flex items-center gap-2">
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
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
          >
            {uploading ? "Reading…" : "Upload notes"}
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-500 hover:border-red-900 hover:text-red-400"
          >
            Delete
          </button>
        </div>
      </header>

      {uploads.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-800/60 px-5 py-2">
          {uploads.slice(0, 6).map((upload) => (
            <span
              key={upload.id}
              className="max-w-52 truncate rounded-full bg-zinc-800/80 px-2.5 py-1 text-[11px] text-zinc-400"
            >
              {upload.filename}
            </span>
          ))}
          {uploads.length > 6 && (
            <span className="rounded-full bg-zinc-800/80 px-2.5 py-1 text-[11px] text-zinc-500">
              +{uploads.length - 6} more
            </span>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-5 py-6">
          {messages.length === 0 && !sending && (
            <div className="mt-16 text-center">
              <p className="text-2xl font-semibold text-zinc-200">
                Start working with {agent.name}
              </p>
              <p className="mt-2 text-sm text-zinc-500">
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
                    ? "max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-sm text-white"
                    : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-200"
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
              <div className="rounded-2xl rounded-bl-sm border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-400">
                <span className="animate-pulse">{agent.name} is working…</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-zinc-800 px-5 py-4">
        <div className="mx-auto flex w-full max-w-3xl items-end gap-2">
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
            className="max-h-40 min-h-11 flex-1 resize-y rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-indigo-500"
          />
          <button
            onClick={() => void submit()}
            disabled={sending || !input.trim()}
            className="h-11 rounded-xl bg-indigo-600 px-5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
