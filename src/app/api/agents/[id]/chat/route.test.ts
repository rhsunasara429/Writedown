import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  engine: {
    getBalance: vi.fn(),
  },
  insertShouldFail: false,
}));

vi.mock("@/lib/api", () => ({
  getApiKey: vi.fn(),
  jsonError: (message: string, status = 400) =>
    new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "content-type": "application/json" },
    }),
}));

vi.mock("@/lib/auth", () => ({
  getViewer: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: vi.fn(),
}));

vi.mock("@/lib/runtime", () => ({
  runAgentMeasured: vi.fn(),
}));

vi.mock("@/lib/usage-recorder", () => ({
  recordExecution: vi.fn(),
}));

vi.mock("@/lib/credits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/credits")>();
  return {
    ...actual,
    createCreditEngine: vi.fn(async () => mocks.engine),
    requireMinimumBalance: vi.fn(async () => undefined),
    chargeExecutionForMeasurement: vi.fn(async () => ({
      amount: 421,
      duplicate: false,
      balanceAfter: 7_079,
      charged: 421,
    })),
    refundExecutionCharge: vi.fn(async () => ({
      duplicate: false,
      transaction: null,
      balanceAfter: 7_500,
      charged: 421,
    })),
  };
});

import { getApiKey } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import {
  chargeExecutionForMeasurement,
  InsufficientCreditsError,
  refundExecutionCharge,
  requireMinimumBalance,
} from "@/lib/credits";
import { runAgentMeasured } from "@/lib/runtime";
import { recordExecution } from "@/lib/usage-recorder";
import type { ExecutionMeasurement } from "@/lib/types";
import { POST } from "./route";

const agentRow = {
  id: "agent-1",
  ownerId: "user-1",
  name: "Slide Builder",
  emoji: "📊",
  tagline: "Builds clear decks",
  instructions: "Build a clear, accurate slide deck from the student's notes.",
  skills: JSON.stringify(["ppt"]),
  theme: "midnight",
  createdAt: 1,
};

function queryResult<T>(rows: T[]) {
  const result = rows as T[] & {
    orderBy: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
  };
  result.orderBy = vi.fn(() => result);
  result.limit = vi.fn(() => result);
  return result;
}

function measurement(
  overrides: Partial<ExecutionMeasurement> = {}
): ExecutionMeasurement {
  return {
    executionId: "exec-1",
    ok: true,
    taskSuccess: true,
    reply: "Here is your deck outline.",
    artifacts: [],
    usage: {
      calls: [],
      totalPromptTokens: 2_000,
      totalCandidatesTokens: 2_210,
      totalTokens: 4_210,
      totalCachedTokens: null,
      totalThoughtsTokens: null,
      usageComplete: true,
      cachedUsageComplete: false,
      thoughtsUsageComplete: false,
      callsComplete: 1,
      callsWithUsage: 1,
      callsWithoutUsage: 0,
      modelBreakdown: {},
    },
    failedCalls: [],
    error: null,
    durationMs: 20,
    metrics: {
      steps: 1,
      toolCalls: 0,
      toolErrors: 0,
      searchCalls: 0,
      searchResults: 0,
      replySource: "model",
      hitStepLimit: false,
      historyMessages: 0,
      historyChars: 0,
      uploadCount: 0,
      uploadChars: 0,
      messageChars: 10,
      agentInstructionsChars: 70,
      replyChars: 24,
      replyWords: 6,
      outputShape: { replyWords: 6, skills: ["ppt"] },
    },
    ...overrides,
  };
}

function request(message = "Make a deck from my notes") {
  return new NextRequest("http://localhost/api/agents/agent-1/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insertShouldFail = false;

  vi.mocked(getApiKey).mockResolvedValue("test-key");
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
  vi.mocked(recordExecution).mockResolvedValue(undefined);
  vi.mocked(mocks.engine.getBalance).mockResolvedValue(7_500);
  vi.mocked(requireMinimumBalance).mockResolvedValue(undefined);
  vi.mocked(chargeExecutionForMeasurement).mockResolvedValue({
    amount: 421,
    duplicate: false,
    balanceAfter: 7_079,
    charged: 421,
  });
  vi.mocked(refundExecutionCharge).mockResolvedValue({
    duplicate: false,
    transaction: null,
    balanceAfter: 7_500,
    charged: 421,
  });

  vi.mocked(getDb).mockResolvedValue({
    select: vi.fn(() => ({
      from: vi.fn((table: unknown) => ({
        where: vi.fn(() =>
          queryResult(table === agents ? [agentRow] : table === messages || table === uploads ? [] : [])
        ),
      })),
    })),
    insert: vi.fn(() => ({
      values: vi.fn(async () => {
        if (mocks.insertShouldFail) {
          throw new Error("Database write failed.");
        }
      }),
    })),
  } as never);
});

describe("authenticated chat credit outcomes", () => {
  it("blocks an unaffordable task before running the agent", async () => {
    vi.mocked(requireMinimumBalance).mockRejectedValue(
      new InsufficientCreditsError("Insufficient credits", 421, 120)
    );

    const response = await POST(request(), {
      params: Promise.resolve({ id: "agent-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(402);
    expect(body).toMatchObject({
      code: "INSUFFICIENT_CREDITS",
      credit: {
        status: "not_charged",
        charged: 0,
        refunded: 0,
        requiredCredits: 421,
        balanceAfter: 120,
      },
    });
    expect(body.credit.message).toContain("421 credits");
    expect(body.credit.message).toContain("120");
    expect(body.credit.message).toContain("No credits were used");
    expect(runAgentMeasured).not.toHaveBeenCalled();
    expect(chargeExecutionForMeasurement).not.toHaveBeenCalled();
    expect(JSON.stringify(body)).not.toMatch(/token|pricing/i);
  });

  it("returns the measured deduction and backend balance after delivery", async () => {
    vi.mocked(runAgentMeasured).mockResolvedValue(measurement());

    const response = await POST(request(), {
      params: Promise.resolve({ id: "agent-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      reply: "Here is your deck outline.",
      credit: {
        status: "charged",
        charged: 421,
        refunded: 0,
        balanceAfter: 7_079,
      },
    });
    expect(body.credit.message).toContain("421 credits used");
    expect(body.credit.message).toContain("7,079 credits left");
    expect(requireMinimumBalance).toHaveBeenCalledWith(
      expect.anything(),
      "user-1",
      421
    );
    expect(chargeExecutionForMeasurement).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        agentCategory: "deck_design",
      })
    );
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: expect.objectContaining({
          responseDelivered: true,
          persistenceSuccess: true,
        }),
      })
    );
  });

  it("refunds automatically when a charged task cannot be persisted", async () => {
    mocks.insertShouldFail = true;
    vi.mocked(runAgentMeasured).mockResolvedValue(measurement());

    const response = await POST(request(), {
      params: Promise.resolve({ id: "agent-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toMatchObject({
      code: "TASK_NOT_DELIVERED",
      credit: {
        status: "refunded",
        charged: 421,
        refunded: 421,
        balanceAfter: 7_500,
      },
    });
    expect(body.credit.message).toContain("421 credits were refunded");
    expect(body.credit.message).toContain("No credits were used");
    expect(refundExecutionCharge).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        amount: 421,
        reason: "Automatic refund: task could not be delivered",
      })
    );
  });

  it("reports a pending refund transparently if the refund cannot finish", async () => {
    mocks.insertShouldFail = true;
    vi.mocked(runAgentMeasured).mockResolvedValue(measurement());
    vi.mocked(refundExecutionCharge).mockRejectedValue(
      new Error("Refund write failed.")
    );

    const response = await POST(request(), {
      params: Promise.resolve({ id: "agent-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toMatchObject({
      code: "TASK_NOT_DELIVERED",
      credit: {
        status: "refund_pending",
        charged: 421,
        refunded: 0,
        balanceAfter: 7_500,
      },
    });
    expect(body.credit.message).toContain("automatic refund is still being processed");
  });

  it("keeps the task uncharged if the measured deduction exceeds the balance", async () => {
    vi.mocked(runAgentMeasured).mockResolvedValue(measurement());
    vi.mocked(chargeExecutionForMeasurement).mockRejectedValue(
      new InsufficientCreditsError("Insufficient credits", 421, 100)
    );

    const response = await POST(request(), {
      params: Promise.resolve({ id: "agent-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(402);
    expect(body).toMatchObject({
      code: "INSUFFICIENT_CREDITS",
      credit: {
        status: "not_charged",
        charged: 0,
        refunded: 0,
        requiredCredits: 421,
        balanceAfter: 100,
      },
    });
    expect(refundExecutionCharge).not.toHaveBeenCalled();
  });

  it("reports a failed model execution as uncharged", async () => {
    vi.mocked(runAgentMeasured).mockResolvedValue(
      measurement({
        ok: false,
        taskSuccess: false,
        reply: null,
        error: new Error("The AI is unavailable."),
      })
    );

    const response = await POST(request(), {
      params: Promise.resolve({ id: "agent-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toMatchObject({
      code: "TASK_FAILED",
      credit: {
        status: "not_charged",
        charged: 0,
        refunded: 0,
        balanceAfter: 7_500,
      },
    });
    expect(chargeExecutionForMeasurement).not.toHaveBeenCalled();
    expect(refundExecutionCharge).not.toHaveBeenCalled();
  });
});
