import { describe, expect, it } from "vitest";
import {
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
