import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getGuestFromRequest: vi.fn(),
}));

vi.mock("@/lib/guest-auth", () => ({
  getGuestFromRequest: mocks.getGuestFromRequest,
  GUEST_STARTER_CREDITS: 2_500,
}));

vi.mock("@/db", () => ({
  getDb: vi.fn(async () => ({
    $fetch: vi.fn(),
    $query: vi.fn(),
  })),
}));

vi.mock("@/lib/credits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/credits")>();
  return {
    ...actual,
    createCreditEngine: vi.fn(async () => ({
      getBalance: vi.fn(async () => 1_842),
      listTransactions: vi.fn(async () => []),
    })),
    studentTaskCostEstimates: vi.fn(() => ({
      study_coach: {
        key: "study_coach",
        label: "Study Coach",
        estimatedCredits: 36,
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
    })),
    studentTaskEstimates: vi.fn(() => ({
      study_coach: { label: "Study Coach", unit: "sessions", remaining: 115 },
      research_scout: { label: "Research Scout", unit: "queries", remaining: 40 },
      slide_builder: { label: "Slide Builder", unit: "decks", remaining: 20 },
      report_writer: { label: "Report Writer", unit: "reports", remaining: 25 },
    })),
    studentAgentKeyFromSkills: vi.fn(() => "study_coach"),
  };
});

import { GET } from "./route";

function request(skills?: string) {
  const query = skills ? `?skills=${encodeURIComponent(skills)}` : "";
  return new NextRequest(`http://localhost/api/guest/credits${query}`);
}

beforeEach(() => {
  mocks.getGuestFromRequest.mockResolvedValue({
    sessionId: "sess-1",
    guest: {
      id: "guest-1",
      name: "Guest",
      email: "guest-1@guests.writedown.local",
      createdAt: Date.now(),
      credits: 2_500,
      guest: true,
    },
  });
});

describe("guest credits API", () => {
  it("returns guest credits and task estimates without skills param", async () => {
    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.credits).toBe(1_842);
    expect(body.starterAllowance).toBe(2_500);
    expect(Object.keys(body.tasksRemaining)).toHaveLength(4);
    expect(Object.keys(body.estimatedCosts)).toHaveLength(4);
    expect(body.agentCreationCost.estimatedCredits).toBe(0);
    expect(body.agentCreationCost.minCredits).toBe(0);
    expect(body.agentCreationCost.maxCredits).toBe(0);
    expect(body.activeAgent).toBeNull();
  });

  it("returns task estimates with skills param", async () => {
    const response = await GET(request("chat"));
    const body = await response.json();
    expect(body.activeAgent).not.toBeNull();
    expect(body.activeAgent.agentKey).toBe("study_coach");
    expect(body.activeAgent.taskLabel).toBe("Study Coach");
  });

  it("rejects when no guest session", async () => {
    mocks.getGuestFromRequest.mockResolvedValue(null);
    const response = await GET(request());
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: "No guest session found." });
  });
});