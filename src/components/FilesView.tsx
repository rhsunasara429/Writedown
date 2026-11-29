"use client";

import { useState } from "react";
import type { Agent, UploadRecord } from "@/lib/types";
import {
  ArrowRightIcon,
  FolderIcon,
  LoaderIcon,
  NotesIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from "./Icons";

interface Props {
  agents: Agent[];
  uploads: UploadRecord[];
  loading: boolean;
  onOpenAgent: (id: string) => void;
  onCreate: () => void;
  onDeleteUpload: (upload: UploadRecord) => Promise<void>;
}

function fileMeta(filename: string): { label: string; tone: string } {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return { label: "PDF", tone: "bg-coral/15 text-coral" };
  if (ext === "docx" || ext === "doc")
    return { label: "DOC", tone: "bg-sky text-[#101018]" };
  if (ext === "md") return { label: "MD", tone: "bg-lime text-[#101018]" };
  return { label: "TXT", tone: "bg-primary-soft text-primary" };
}

function formatDate(value: number): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function FilesView({
  agents,
  uploads,
  loading,
  onOpenAgent,
  onCreate,
  onDeleteUpload,
}: Props) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function remove(upload: UploadRecord) {
    if (deletingId) return;
    setDeletingId(upload.id);
    setError("");
    try {
      await onDeleteUpload(upload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that file.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="dot-grid relative flex-1 overflow-y-auto">
      <div className="pointer-events-none absolute -top-24 right-10 h-64 w-64 rounded-full bg-sky/20 blur-[100px]" />
      <div className="relative z-10 mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 lg:py-10">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
              Library
            </p>
            <h1 className="mt-2 font-display text-[2rem] leading-tight font-bold tracking-[-0.04em]">
              Your files
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Lecture notes, readings, and docs your agents can work from.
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
          <div className="animate-fade-up mt-6 flex gap-2 overflow-x-auto pb-1">
            {agents.map((agent) => (
              <button
                key={agent.id}
                onClick={() => onOpenAgent(agent.id)}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface py-1.5 pr-3 pl-1.5 text-xs font-semibold text-ink transition hover:border-primary/30 hover:bg-surface-soft"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-paper text-sm">
                  {agent.emoji || "🤖"}
                </span>
                {agent.name}
                <UploadIcon className="h-3 w-3 text-muted" />
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-danger/20 bg-danger/8 px-3.5 py-2.5 text-xs text-danger">
            {error}
          </p>
        )}

        {loading ? (
          <div className="mt-6 space-y-2">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-16 animate-pulse rounded-2xl border border-line bg-surface"
              />
            ))}
          </div>
        ) : uploads.length === 0 ? (
          <div className="animate-fade-up mt-8 rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <FolderIcon className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold tracking-[-0.03em]">
              No files yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              {agents.length
                ? "Open an agent and upload a PDF, Word doc, or markdown file. Your agent will use it as context."
                : "Create an agent first, then upload your lecture notes and readings."}
            </p>
            {agents.length ? (
              <button
                onClick={() => onOpenAgent(agents[0].id)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong"
              >
                <NotesIcon className="h-4 w-4" />
                Open {agents[0].name}
              </button>
            ) : (
              <button
                onClick={onCreate}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong"
              >
                <PlusIcon className="h-4 w-4" />
                Create an agent
              </button>
            )}
          </div>
        ) : (
          <div className="animate-fade-up mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line bg-surface-soft px-4 py-2.5">
              <p className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
                All files
              </p>
              <p className="text-[11px] text-muted">
                {uploads.length} {uploads.length === 1 ? "file" : "files"}
              </p>
            </div>
            <div className="divide-y divide-line">
              {uploads.map((upload) => {
                const meta = fileMeta(upload.filename);
                return (
                  <div
                    key={upload.id}
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-soft/60"
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[10px] font-bold ${meta.tone}`}
                    >
                      {meta.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {upload.filename}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                        <button
                          onClick={() => onOpenAgent(upload.agentId ?? "")}
                          className="inline-flex items-center gap-1 font-medium hover:text-primary"
                        >
                          <span>{upload.agentEmoji || "🤖"}</span>
                          {upload.agentName ?? "Agent"}
                        </button>
                        <span className="text-line">·</span>
                        <span>{formatDate(upload.createdAt)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => onOpenAgent(upload.agentId ?? "")}
                        title="Open workspace"
                        aria-label="Open workspace"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface hover:text-ink"
                      >
                        <ArrowRightIcon className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => void remove(upload)}
                        disabled={deletingId === upload.id}
                        title="Delete file"
                        aria-label="Delete file"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-danger/8 hover:text-danger disabled:opacity-50"
                      >
                        {deletingId === upload.id ? (
                          <LoaderIcon className="h-4 w-4" />
                        ) : (
                          <TrashIcon className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
