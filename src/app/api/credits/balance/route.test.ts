import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  engine: {
    grantStarter: vi.fn(),
    getBalance: vi.fn(),
  },
  agentRows: [] as Array<{
    id: string;
    name: string;
    skills: string;
  }>,
}));

vi.mock("@/lib/auth", () => ({
  getViewer: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: vi.fn(),
}));

vi.mock("@/lib/credits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/credits")>();
  return {
    ...actual,
    createCreditEngine: vi.fn(async () => mocks.engine),
  };
});

import { getViewer } from "@/lib/auth";
import { getDb } from "@/db";
import { GET } from "./route";

function queryResult<T>(rows: T[]) {
  const result = rows as T[] & {
    orderBy: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
  };
  result.orderBy = vi.fn(() => result);
  result.limit = vi.fn(() => result);
  return result;
}

function request(agentId?: string) {
  const query = agentId ? `?agentId=${encodeURIComponent(agentId)}` : "";
  return new NextRequest(`http://localhost/api/credits/balance${query}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.agentRows = [];

  vi.mocked(getViewer).mockResolvedValue({
    id: "user-1",
    guest: false,
    user: {
      id: "user-1",
      name: "Student",
      email: "student@example.com",
      createdAt: 0,
    },
  });
  vi.mocked(mocks.engine.grantStarter).mockResolvedValue({
    granted: false,
    balance: 7_433,
  });
  vi.mocked(mocks.engine.getBalance).mockResolvedValue(7_433);

  vi.mocked(getDb).mockResolvedValue({
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => queryResult(mocks.agentRows)),
      })),
    })),
  } as never);
});

describe("credit balance route", () => {
  it("returns the exact backend balance and all four student task estimates", async () => {
    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toMatchObject({
      credits: 7_433,
      starterAllowance: 7_500,
      agentCreationCost: {
        estimatedCredits: 57,
        minCredits: 54,
        maxCredits: 57,
      },
      activeAgent: null,
    });
    expect(Object.keys(body.tasksRemaining)).toEqual([
      "study_coach",
      "research_scout",
      "slide_builder",
      "report_writer",
    ]);
    expect(body.estimatedCosts.study_coach).toMatchObject({
      estimatedCredits: 67,
      minCredits: 36,
      maxCredits: 90,
    });
    expect(body.estimatedCosts.research_scout).toMatchObject({
      estimatedCredits: 193,
      minCredits: 122,
      maxCredits: 292,
    });
    expect(body.estimatedCosts.slide_builder).toMatchObject({
      estimatedCredits: 421,
      minCredits: 341,
      maxCredits: 504,
    });
    expect(body.estimatedCosts.report_writer).toMatchObject({
      estimatedCredits: 331,
      minCredits: 237,
      maxCredits: 422,
    });
    expect(JSON.stringify(body)).not.toMatch(/token|pricing/i);
  });

  it("returns a backend-owned estimate for an owned active agent", async () => {
    mocks.agentRows = [
      {
        id: "agent-1",
        name: "Deck Builder",
        skills: JSON.stringify(["ppt", "report", "web"]),
      },
    ];

    const response = await GET(request("agent-1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.activeAgent).toMatchObject({
      agentId: "agent-1",
      agentKey: "slide_builder",
      agentLabel: "Deck Builder",
      taskLabel: "Slide Builder",
      estimatedCredits: 421,
      minCredits: 341,
      maxCredits: 504,
    });
    expect(body.activeAgent.tasksRemaining).toMatchObject({
      label: "Slide Builder",
      unit: "decks",
    });
  });

  it("does not expose an estimate for an agent the student does not own", async () => {
    mocks.agentRows = [];

    const response = await GET(request("another-agent"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Agent not found." });
  });

  it("requires an authenticated student", async () => {
    vi.mocked(getViewer).mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Sign in to continue." });
  });
});
