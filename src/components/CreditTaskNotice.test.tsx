import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CreditTaskNotice from "./CreditTaskNotice";

describe("CreditTaskNotice", () => {
  it("shows a friendly insufficient-credit message", () => {
    const markup = renderToStaticMarkup(
      <CreditTaskNotice
        outcome={{
          status: "not_charged",
          charged: 0,
          refunded: 0,
          balanceAfter: 120,
          requiredCredits: 421,
          message:
            "You’re close to the end of your starter allowance. This task needs about 421 credits, but you have 120. No credits were used.",
        }}
      />
    );

    expect(markup).toContain("No credits used");
    expect(markup).toContain("starter allowance");
    expect(markup).toContain("No credits were used");
  });

  it("shows when a failed delivery was refunded", () => {
    const markup = renderToStaticMarkup(
      <CreditTaskNotice
        outcome={{
          status: "refunded",
          charged: 421,
          refunded: 421,
          balanceAfter: 7_500,
          message:
            "This task could not be delivered, so 421 credits were refunded. No credits were used.",
        }}
      />
    );

    expect(markup).toContain("Credits refunded");
    expect(markup).toContain("421 credits were refunded");
  });
});
