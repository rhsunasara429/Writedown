import type { CreditBalanceResponse, CreditOutcome } from "@/lib/credit-types";

/**
 * Applies the server-reported balance from a credit outcome to the last known
 * balance, so displays (e.g. the navbar pill) update immediately after work
 * even if a follow-up balance refetch fails. Returns the balance unchanged
 * when there is no balance or the outcome carries no server balance.
 * Estimates such as tasks-remaining are left as-is and refreshed by the
 * caller's subsequent balance fetch.
 */
export function applyCreditOutcomeBalance(
  balance: CreditBalanceResponse | null,
  outcome: CreditOutcome | null | undefined
): CreditBalanceResponse | null {
  if (!balance || !outcome || outcome.balanceAfter === null || outcome.balanceAfter === undefined) {
    return balance;
  }
  if (outcome.balanceAfter === balance.credits) return balance;
  return { ...balance, credits: outcome.balanceAfter };
}

export function chargedCreditOutcome(input: {
  charged: number;
  balanceAfter: number | null;
}): CreditOutcome {
  const balance = input.balanceAfter;
  const balanceText =
    balance === null ? "" : ` ${balance.toLocaleString()} credits left.`;
  return {
    status: "charged",
    charged: input.charged,
    refunded: 0,
    balanceAfter: balance,
    message: `Task complete — ${input.charged.toLocaleString()} credits used.${balanceText}`,
  };
}

export function notChargedCreditOutcome(input: {
  balanceAfter: number | null;
  message?: string;
  requiredCredits?: number;
}): CreditOutcome {
  return {
    status: "not_charged",
    charged: 0,
    refunded: 0,
    balanceAfter: input.balanceAfter,
    requiredCredits: input.requiredCredits,
    message:
      input.message ??
      "This task did not finish, so no credits were used. You can try again.",
  };
}

export function refundedCreditOutcome(input: {
  charged: number;
  refunded: number;
  balanceAfter: number | null;
}): CreditOutcome {
  return {
    status: "refunded",
    charged: input.charged,
    refunded: input.refunded,
    balanceAfter: input.balanceAfter,
    message: `This task could not be delivered, so ${input.refunded.toLocaleString()} credits were refunded. No credits were used.`,
  };
}

export function refundPendingCreditOutcome(input: {
  charged: number;
  balanceAfter: number | null;
}): CreditOutcome {
  return {
    status: "refund_pending",
    charged: input.charged,
    refunded: 0,
    balanceAfter: input.balanceAfter,
    message:
      "This task could not be delivered. The automatic refund is still being processed.",
  };
}

export function insufficientCreditsOutcome(input: {
  requiredCredits: number;
  availableCredits: number;
}): CreditOutcome {
  return {
    status: "not_charged",
    charged: 0,
    refunded: 0,
    balanceAfter: input.availableCredits,
    requiredCredits: input.requiredCredits,
    message: `You’re close to the end of your starter allowance. This task needs about ${input.requiredCredits.toLocaleString()} credits, but you have ${input.availableCredits.toLocaleString()}. No credits were used.`,
  };
}
