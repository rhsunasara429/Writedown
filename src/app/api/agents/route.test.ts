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

vi.mock("@/lib/agent-factory", () => ({
  designAgentMeasured: vi.fn(),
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
      amount: 57,
      duplicate: false,
      balanceAfter: 7_443,
      charged: 57,
    })),
    refundExecutionCharge: vi.fn(async () => ({
      duplicate: false,
      transaction: null,
      balanceAfter: 7_500,
      charged: 57,
    })),
  };
});

import { getApiKey } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import { getDb } from "@/db";
import { designAgentMeasured } from "@/lib/agent-factory";
import {
  chargeExecutionForMeasurement,
  InsufficientCreditsError,
  refundExecutionCharge,
  requireMinimumBalance,
} from "@/lib/credits";
import { recordExecution } from "@/lib/usage-recorder";
import { POST } from "./route";

const spec = {
  name: "Study Coach",
  emoji: "🎓",
  tagline: "Explains concepts clearly",
  instructions: "Explain the student's material clearly and check their understanding.",
  skills: ["chat" as const],
  theme: "midnight" as const,
};

function request() {
  return new NextRequest("http://localhost/api/agents", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      description: "Create a friendly study coach for college students.",
    }),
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
    amount: 57,
    duplicate: false,
    balanceAfter: 7_443,
    charged: 57,
  });
  vi.mocked(refundExecutionCharge).mockResolvedValue({
    duplicate: false,
    transaction: null,
    balanceAfter: 7_500,
    charged: 57,
  });
  vi.mocked(designAgentMeasured).mockResolvedValue({
    ok: true,
    spec,
    usage: null,
    failedCalls: [],
    error: null,
    durationMs: 20,
    outputValid: true,
  });

  vi.mocked(getDb).mockResolvedValue({
    insert: vi.fn(() => ({
      values: vi.fn(async () => {
        if (mocks.insertShouldFail) {
          throw new Error("Database write failed.");
        }
      }),
    })),
  } as never);
});

describe("agent creation credit outcomes", () => {
  it("blocks creation when the student cannot afford the estimate", async () => {
    vi.mocked(requireMinimumBalance).mockRejectedValue(
      new InsufficientCreditsError("Insufficient credits", 57, 20)
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(402);
    expect(body).toMatchObject({
      code: "INSUFFICIENT_CREDITS",
      credit: {
        status: "not_charged",
        charged: 0,
        refunded: 0,
        requiredCredits: 57,
        balanceAfter: 20,
      },
    });
    expect(designAgentMeasured).not.toHaveBeenCalled();
    expect(chargeExecutionForMeasurement).not.toHaveBeenCalled();
  });

  it("returns the measured creation deduction and backend balance", async () => {
    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.agent).toMatchObject({
      name: "Study Coach",
      skills: ["chat"],
    });
    expect(body.credit).toMatchObject({
      status: "charged",
      charged: 57,
      refunded: 0,
      balanceAfter: 7_443,
    });
    expect(body.credit.message).toContain("57 credits used");
    expect(requireMinimumBalance).toHaveBeenCalledWith(
      expect.anything(),
      "user-1",
      57
    );
    expect(chargeExecutionForMeasurement).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        agentCategory: "agent_design",
      })
    );
  });

  it("refunds automatically when a charged agent cannot be saved", async () => {
    mocks.insertShouldFail = true;

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toMatchObject({
      code: "TASK_NOT_DELIVERED",
      credit: {
        status: "refunded",
        charged: 57,
        refunded: 57,
        balanceAfter: 7_500,
      },
    });
    expect(body.credit.message).toContain("57 credits were refunded");
    expect(refundExecutionCharge).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        amount: 57,
        reason: "Automatic refund: agent could not be saved",
      })
    );
  });
});
