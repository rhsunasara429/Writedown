"use client";

import { useState } from "react";
import type { Artifact } from "@/lib/types";
import { downloadDeck } from "@/lib/pptx";
import { downloadReport } from "@/lib/docx";
import { CheckIcon, DownloadIcon, LoaderIcon } from "./Icons";

export default function ArtifactCard({ artifact }: { artifact: Artifact }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isDeck = artifact.kind === "pptx";
  const isReport = artifact.kind === "docx";
  const title = isDeck
    ? artifact.deck.title
    : isReport
      ? artifact.report.title
      : "Study material";
  const meta = isDeck
    ? `PowerPoint · ${artifact.deck.slides.length + 1} slides`
    : isReport
      ? `Word report · ${artifact.report.sections.length} sections`
      : "Ready to download";
  const label = isDeck ? "PPTX" : isReport ? "DOCX" : "FILE";
  const tone = isDeck ? "bg-coral/15 text-coral" : "bg-sky text-[#101018]";

  async function handleDownload() {
    if (!isDeck && !isReport) return;
    setBusy(true);
    setError("");
    try {
      if (artifact.kind === "pptx") {
        await downloadDeck(artifact.deck);
      } else if (artifact.kind === "docx") {
        await downloadReport(artifact.report);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-line bg-paper p-3">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold tracking-wide ${tone}`}
        >
          {label}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
            <CheckIcon className="h-3 w-3 text-success" />
            {meta}
          </p>
        </div>
        {(isDeck || isReport) && (
          <button
            onClick={() => void handleDownload()}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-strong disabled:opacity-50"
          >
            {busy ? (
              <LoaderIcon className="h-3.5 w-3.5" />
            ) : (
              <DownloadIcon className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{busy ? "Building…" : "Download"}</span>
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
