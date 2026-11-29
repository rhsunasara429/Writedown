"use client";

import { useState } from "react";
import type { Artifact } from "@/lib/types";
import { downloadDeck } from "@/lib/pptx";
import { downloadReport } from "@/lib/docx";

export default function ArtifactCard({ artifact }: { artifact: Artifact }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isDeck = artifact.kind === "pptx";
  const title = isDeck ? artifact.deck.title : artifact.report.title;
  const meta = isDeck
    ? `PowerPoint · ${artifact.deck.slides.length} slides`
    : `Word report · ${artifact.report.sections.length} sections`;

  async function handleDownload() {
    setBusy(true);
    setError("");
    try {
      if (artifact.kind === "pptx") {
        await downloadDeck(artifact.deck);
      } else {
        await downloadReport(artifact.report);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-[10px] font-bold tracking-wide text-indigo-300">
          {isDeck ? "PPTX" : "DOCX"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">{title}</p>
          <p className="text-xs text-zinc-400">{meta}</p>
        </div>
        <button
          onClick={() => void handleDownload()}
          disabled={busy}
          className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {busy ? "Building…" : "Download"}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
