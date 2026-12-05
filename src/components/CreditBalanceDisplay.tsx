"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import Modal from "./Modal";

interface CreditDetail {
  credits: number;
  tasksRemaining: Record<string, { label: string; unit: string; remaining: number }>;
}

interface CreditBalanceDisplayProps {
  onOpenDetails?: () => void;
  compact?: boolean;
}

export default function CreditBalanceDisplay({ onOpenDetails, compact = false }: CreditBalanceDisplayProps) {
  const [balance, setBalance] = useState<number | null>(null);
  const [tasksRemaining, setTasksRemaining] = useState<
    Record<string, { label: string; unit: string; remaining: number }>
  >({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await apiFetch<CreditDetail>("/api/credits/balance", {
          cache: "no-store",
        });
        if (!cancelled) {
          setBalance(data.credits);
          setTasksRemaining(data.tasksRemaining);
        }
      } catch {
        // Silent fail - balance will show null/0 until next load
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading && balance === null) {
    return null;
  }

  const hasDetails = typeof onOpenDetails === "function";

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-white">
            <span className="h-3 w-3" />
          </span>
          <span className="text-[11px] font-medium text-ink">Credits</span>
        </div>
        <span className="text-[13px] font-semibold text-primary">
          {balance !== null ? balance : "—"}
        </span>
      </div>

      {balance !== null && (
        <div className="mt-3 text-[10px] text-muted">
          <span className="font-semibold text-ink">Tasks remaining</span>
          {Object.entries(tasksRemaining).map(([key, meta]) => {
            const remaining = meta.remaining;
            return (
              <div key={key} className="flex items-center gap-1.5 my-1.5">
                <span className="text-[10px] text-muted">{meta.label}</span>
                <span
                  className={`text-[10px] font-medium ${
                    remaining >= 1 ? "text-ink" : "text-muted"
                  }`}
                >
                  {remaining >= 1 ? `${remaining} ${meta.unit}` : "None"}
                </span>
              </div>
            );
          })}
          <div className="mt-2 text-[9px] text-muted">
            Cost per task varies by agent and complexity
          </div>
        </div>
      )}

      {!compact && hasDetails && (
        <button
          onClick={onOpenDetails}
          className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary hover:text-primary-strong"
        >
          View credits & details
        </button>
      )}
    </div>
  );
}

export function CreditDetailsModal({
  open,
  onClose,
  credits,
  tasksRemaining,
}: {
  open: boolean;
  onClose: () => void;
  credits: number | null;
  tasksRemaining: Record<string, { label: string; unit: string; remaining: number }>;
}) {
  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} className="max-w-md" labelledBy="credit-details-title">
      <div className="p-6">
        <h2
          id="credit-details-title"
          className="font-display text-xl font-bold tracking-[-0.03em] text-ink"
        >
          Credits
        </h2>
        <p className="mt-1 text-xs text-muted">
          Your Writedown credit balance and task estimates.
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-paper p-4">
          <p className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
            Available credits
          </p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {credits !== null ? credits.toLocaleString() : "—"}
          </p>
        </div>

        <p className="mt-5 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
          Tasks remaining
        </p>
        <div className="mt-2 space-y-1.5">
          {Object.entries(tasksRemaining).map(([key, meta]) => (
            <div key={key} className="flex items-center justify-between text-xs">
              <span className="text-ink">{meta.label}</span>
              <span className="text-muted">
                {meta.remaining >= 1 ? `${meta.remaining} ${meta.unit}` : "None"}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-paper p-4 text-[11px] leading-relaxed text-muted">
          <p className="font-semibold text-ink">How credits work</p>
          <p className="mt-1">
            You start with a one-time allowance of 7,500 credits. Each finished task
            deducts credits. Failed or cancelled tasks cost nothing.
          </p>
          <p className="mt-1">
            Remaining tasks are an estimate from your balance — costs vary by task
            and complexity.
          </p>
        </div>
      </div>
    </Modal>
  );
}
