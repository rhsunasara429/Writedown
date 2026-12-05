"use client";

import type { CreditOutcome } from "@/lib/credit-types";
import {
  AlertTriangleIcon,
  CheckIcon,
  RotateCcwIcon,
  SparkleIcon,
} from "./Icons";

export default function CreditTaskNotice({
  outcome,
}: {
  outcome: CreditOutcome | null;
}) {
  if (!outcome) return null;

  if (outcome.status === "charged") {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-xl border border-success/20 bg-success/8 px-3 py-2.5 text-xs text-ink"
      >
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-success text-white">
          <CheckIcon className="h-3.5 w-3.5" />
        </span>
        <div>
          <p className="font-semibold text-ink">Task complete</p>
          <p className="mt-0.5 leading-relaxed text-muted">{outcome.message}</p>
        </div>
      </div>
    );
  }

  if (outcome.status === "refunded") {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/8 px-3 py-2.5 text-xs text-ink"
      >
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
          <RotateCcwIcon className="h-3.5 w-3.5" />
        </span>
        <div>
          <p className="font-semibold text-ink">Credits refunded</p>
          <p className="mt-0.5 leading-relaxed text-muted">{outcome.message}</p>
        </div>
      </div>
    );
  }

  const pending = outcome.status === "refund_pending";
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-xs text-ink"
    >
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-[#101018]">
        {pending ? (
          <RotateCcwIcon className="h-3.5 w-3.5" />
        ) : (
          <AlertTriangleIcon className="h-3.5 w-3.5" />
        )}
      </span>
      <div>
        <p className="font-semibold text-ink">
          {pending ? "Refund in progress" : "No credits used"}
        </p>
        <p className="mt-0.5 leading-relaxed text-muted">{outcome.message}</p>
      </div>
    </div>
  );
}

export function CreditEstimate({
  estimatedCredits,
  minCredits,
  maxCredits,
  tasksRemaining,
}: {
  estimatedCredits: number;
  minCredits: number;
  maxCredits: number;
  tasksRemaining: string;
}) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[10px] text-muted">
      <span className="inline-flex items-center gap-1.5">
        <SparkleIcon className="h-3 w-3 text-primary" />
        About {estimatedCredits} credits for this task
        <span className="hidden sm:inline">
          ({minCredits}–{maxCredits} depending on the work)
        </span>
      </span>
      <span className="font-semibold text-ink">{tasksRemaining}</span>
    </div>
  );
}
