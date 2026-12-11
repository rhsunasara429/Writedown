import { describe, expect, it } from "vitest";
import type { CreditBalanceResponse } from "./credit-types";
import {
  applyCreditOutcomeBalance,
  chargedCreditOutcome,
  insufficientCreditsOutcome,
  notChargedCreditOutcome,
  refundedCreditOutcome,
} from "./credit-outcomes";

describe("student-facing credit outcomes", () => {
  it("reports a completed task and the backend balance", () => {
    const outcome = chargedCreditOutcome({ charged: 67, balanceAfter: 7_433 });
    expect(outcome).toMatchObject({
      status: "charged",
      charged: 67,
      refunded: 0,
      balanceAfter: 7_433,
    });
    expect(outcome.message).toContain("Task complete");
    expect(outcome.message).toContain("67 credits used");
    expect(outcome.message).not.toMatch(/token|pricing/i);
  });

  it("makes a failed task friendly and explicit about no charge", () => {
    const outcome = notChargedCreditOutcome({ balanceAfter: 7_500 });
    expect(outcome.status).toBe("not_charged");
    expect(outcome.message).toContain("no credits were used");
  });

  it("makes an automatic refund transparent", () => {
    const outcome = refundedCreditOutcome({
      charged: 421,
      refunded: 421,
      balanceAfter: 7_500,
    });
    expect(outcome.status).toBe("refunded");
    expect(outcome.message).toContain("421 credits were refunded");
    expect(outcome.message).toContain("No credits were used");
  });

  it("explains an insufficient balance without implying a charge", () => {
    const outcome = insufficientCreditsOutcome({
      requiredCredits: 421,
      availableCredits: 120,
    });
    expect(outcome.status).toBe("not_charged");
    expect(outcome.requiredCredits).toBe(421);
    expect(outcome.message).toContain("421 credits");
    expect(outcome.message).toContain("120");
    expect(outcome.message).toContain("No credits were used");
  });
});

describe("applyCreditOutcomeBalance", () => {
  const balance: CreditBalanceResponse = {
    credits: 2_500,
    starterAllowance: 2_500,
    tasksRemaining: {
      study_coach: { label: "Study Coach", unit: "sessions", remaining: 35 },
      research_scout: { label: "Research Scout", unit: "queries", remaining: 10 },
      slide_builder: { label: "Slide Builder", unit: "decks", remaining: 5 },
      report_writer: { label: "Report Writer", unit: "reports", remaining: 5 },
    },
    estimatedCosts: {
      study_coach: { key: "study_coach", label: "Study Coach", estimatedCredits: 67, minCredits: 36, maxCredits: 90 },
      research_scout: { key: "research_scout", label: "Research Scout", estimatedCredits: 193, minCredits: 122, maxCredits: 292 },
      slide_builder: { key: "slide_builder", label: "Slide Builder", estimatedCredits: 420, minCredits: 341, maxCredits: 504 },
      report_writer: { key: "report_writer", label: "Report Writer", estimatedCredits: 331, minCredits: 237, maxCredits: 422 },
    },
    agentCreationCost: { estimatedCredits: 0, minCredits: 0, maxCredits: 0 },
    activeAgent: null,
  };

  it("updates the displayed balance from a charged outcome without mutating the original", () => {
    const outcome = chargedCreditOutcome({ charged: 67, balanceAfter: 2_433 });
    const next = applyCreditOutcomeBalance(balance, outcome);
    expect(next?.credits).toBe(2_433);
    expect(next).not.toBe(balance);
    expect(balance.credits).toBe(2_500);
    // Untouched fields are preserved for the follow-up refetch to recompute.
    expect(next?.tasksRemaining).toBe(balance.tasksRemaining);
  });

  it("updates the displayed balance from an insufficient-credits outcome", () => {
    const outcome = insufficientCreditsOutcome({ requiredCredits: 421, availableCredits: 120 });
    expect(applyCreditOutcomeBalance(balance, outcome)?.credits).toBe(120);
  });

  it("is a no-op when the outcome has no server balance", () => {
    const outcome = notChargedCreditOutcome({ balanceAfter: null });
    expect(applyCreditOutcomeBalance(balance, outcome)).toBe(balance);
    expect(applyCreditOutcomeBalance(balance, null)).toBe(balance);
    expect(applyCreditOutcomeBalance(balance, undefined)).toBe(balance);
  });

  it("is a no-op when there is no known balance yet", () => {
    const outcome = chargedCreditOutcome({ charged: 67, balanceAfter: 2_433 });
    expect(applyCreditOutcomeBalance(null, outcome)).toBeNull();
  });

  it("returns the same object when the balance is already current", () => {
    const outcome = chargedCreditOutcome({ charged: 67, balanceAfter: 2_500 });
    expect(applyCreditOutcomeBalance(balance, outcome)).toBe(balance);
  });
});
