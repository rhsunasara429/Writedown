"use client";

import type {
  CreditBalanceResponse,
  StudentAgentKey,
  TaskCostEstimate,
} from "@/lib/credit-types";
import {
  GlobeIcon,
  NotesIcon,
  ReportIcon,
  SlidesIcon,
  SparkleIcon,
} from "./Icons";
import Modal from "./Modal";

interface CreditBalanceDisplayProps {
  balance: CreditBalanceResponse | null;
  onOpenDetails?: () => void;
}

const AGENT_ICONS: Record<StudentAgentKey, typeof NotesIcon> = {
  study_coach: NotesIcon,
  research_scout: GlobeIcon,
  slide_builder: SlidesIcon,
  report_writer: ReportIcon,
};

function estimatedCostText(cost: TaskCostEstimate): string {
  return `About ${cost.estimatedCredits} credits (${cost.minCredits}–${cost.maxCredits} depending on the task)`;
}

export default function CreditBalanceDisplay({
  balance,
  onOpenDetails,
}: CreditBalanceDisplayProps) {
  if (!balance) return null;

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <SparkleIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink">Your study allowance</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Keep creating. Your remaining-task estimates update as you work.
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
            Available credits
          </p>
          <p className="mt-0.5 text-xl font-bold text-ink">
            {balance.credits.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {Object.values(balance.estimatedCosts).map((cost) => {
          const Icon = AGENT_ICONS[cost.key];
          const remaining = balance.tasksRemaining[cost.key];
          return (
            <div
              key={cost.key}
              className="rounded-xl border border-line bg-paper p-3"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-[11px] font-bold text-ink">
                  {cost.label}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-ink">
                ~{remaining.remaining.toLocaleString()} {remaining.unit}
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                {estimatedCostText(cost)}
              </p>
            </div>
          );
        })}
      </div>

      {onOpenDetails && (
        <button
          type="button"
          onClick={onOpenDetails}
          className="mt-3 text-[11px] font-semibold text-primary transition hover:text-primary-strong"
        >
          See how credits work
        </button>
      )}
    </section>
  );
}

export function CreditDetailsModal({
  open,
  onClose,
  balance,
}: {
  open: boolean;
  onClose: () => void;
  balance: CreditBalanceResponse | null;
}) {
  if (!open || !balance) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="max-w-lg"
      labelledBy="credit-details-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-6">
        <h2
          id="credit-details-title"
          className="font-display text-xl font-bold tracking-[-0.03em] text-ink"
        >
          Your credits
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          A simple view of what you can still make and what each task costs.
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-paper p-4">
          <p className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
            Available credits
          </p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {balance.credits.toLocaleString()}
          </p>
        </div>

        <p className="mt-5 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
          Tasks remaining
        </p>
        <div className="mt-2 space-y-2">
          {Object.values(balance.estimatedCosts).map((cost) => {
            const remaining = balance.tasksRemaining[cost.key];
            const Icon = AGENT_ICONS[cost.key];
            return (
              <div
                key={cost.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {cost.label}
                    </p>
                    <p className="text-[10px] text-muted">
                      {estimatedCostText(cost)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-ink">
                  ~{remaining.remaining.toLocaleString()} {remaining.unit}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-paper p-4 text-[11px] leading-relaxed text-muted">
          <p className="font-semibold text-ink">How credits work</p>
          <p className="mt-1">
            Your one-time starter allowance is {balance.starterAllowance.toLocaleString()} credits.
            We deduct credits after a task finishes. The amount depends on the
            agent and how much work the task needs.
          </p>
          <p className="mt-1">
            A task that fails before delivery is not charged. If a system issue
            deducts credits for work we could not deliver, those credits are
            refunded automatically.
          </p>
          <p className="mt-1">
            Remaining tasks and per-task costs are estimates, so the exact amount
            can vary with your request.
          </p>
        </div>
      </div>
    </Modal>
  );
}
