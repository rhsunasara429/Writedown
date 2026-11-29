"use client";

import Modal from "./Modal";
import { AlertTriangleIcon, LoaderIcon } from "./Icons";

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  busy = false,
  error = "",
  onCancel,
  onConfirm,
}: Props) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} className="max-w-md">
      <div className="p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          <AlertTriangleIcon className="h-5 w-5" />
        </span>
        <h2 className="mt-4 font-display text-xl font-bold tracking-[-0.03em] text-ink">
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
        {error && (
          <p className="mt-3 rounded-lg border border-danger/20 bg-danger/8 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {busy && <LoaderIcon className="h-4 w-4" />}
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
