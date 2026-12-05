import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CreditBalanceResponse } from "@/lib/credit-types";
import CreditBalanceDisplay from "./CreditBalanceDisplay";

const balance: CreditBalanceResponse = {
  credits: 7_433,
  starterAllowance: 7_500,
  tasksRemaining: {
    study_coach: {
      label: "Study Coach",
      unit: "sessions",
      remaining: 115,
    },
    research_scout: {
      label: "Research Scout",
      unit: "queries",
      remaining: 40,
    },
    slide_builder: {
      label: "Slide Builder",
      unit: "decks",
      remaining: 20,
    },
    report_writer: {
      label: "Report Writer",
      unit: "reports",
      remaining: 25,
    },
  },
  estimatedCosts: {
    study_coach: {
      key: "study_coach",
      label: "Study Coach",
      estimatedCredits: 67,
      minCredits: 36,
      maxCredits: 90,
    },
    research_scout: {
      key: "research_scout",
      label: "Research Scout",
      estimatedCredits: 193,
      minCredits: 122,
      maxCredits: 292,
    },
    slide_builder: {
      key: "slide_builder",
      label: "Slide Builder",
      estimatedCredits: 421,
      minCredits: 341,
      maxCredits: 504,
    },
    report_writer: {
      key: "report_writer",
      label: "Report Writer",
      estimatedCredits: 331,
      minCredits: 237,
      maxCredits: 422,
    },
  },
  agentCreationCost: {
    estimatedCredits: 57,
    minCredits: 54,
    maxCredits: 57,
  },
  activeAgent: null,
};

describe("CreditBalanceDisplay", () => {
  it("shows the backend balance and all four student task estimates", () => {
    const markup = renderToStaticMarkup(
      <CreditBalanceDisplay balance={balance} onOpenDetails={() => {}} />
    );

    expect(markup).toContain("7,433");
    expect(markup).toContain("Study Coach");
    expect(markup).toContain("Research Scout");
    expect(markup).toContain("Slide Builder");
    expect(markup).toContain("Report Writer");
    expect(markup).toContain("~115 sessions");
    expect(markup).toContain("~40 queries");
    expect(markup).toContain("~20 decks");
    expect(markup).toContain("~25 reports");
    expect(markup).toContain("About 421 credits");
  });

  it("keeps student copy free of token counts and API pricing", () => {
    const markup = renderToStaticMarkup(
      <CreditBalanceDisplay balance={balance} />
    );
    expect(markup).not.toMatch(/token/i);
    expect(markup).not.toMatch(/pricing/i);
    expect(markup).not.toMatch(/\$[0-9]/);
  });

  it("uses a responsive grid for narrow screens", () => {
    const markup = renderToStaticMarkup(
      <CreditBalanceDisplay balance={balance} />
    );
    expect(markup).toContain("grid-cols-2");
    expect(markup).toContain("lg:grid-cols-4");
  });
});
