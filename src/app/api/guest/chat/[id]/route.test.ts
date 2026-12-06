import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getGuestFromRequest: vi.fn(),
  getGuestRateLimitConfig: vi.fn(),
  checkRateLimit: vi.fn(),
  requireMinimumBalance: vi.fn(),
  chargeExecutionForMeasurement: vi.fn(),
  recordExecution: vi.fn(),
  runAgentMeasured: vi.fn(),
  getApiKey: vi.fn(),
  jsonError: (message: string, status = 400) =>
    new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "content-type": "application/json" },
    }),
}));

vi.mock("@/lib/api", () => ({
  getApiKey: mocks.getApiKey,
  jsonError: mocks.jsonError,
}));

vi.mock("@/lib/runtime", () => ({
  runAgentMeasured: mocks.runAgentMeasured,
}));

vi.mock("@/lib/usage-recorder", () => ({
  recordExecution: mocks.recordExecution,
}));

vi.mock("@/db", () => ({
  getDb: vi.fn(async () => ({})),
}));

vi.mock("@/lib/guest-auth", () => ({
  getGuestFromRequest: mocks.getGuestFromRequest,
}));

vi.mock("@/lib/rate-limit", () => ({
  getGuestRateLimitConfig: mocks.getGuestRateLimitConfig,
  checkRateLimit: mocks.checkRateLimit,
  RateLimitError: class RateLimitError extends Error {
    readonly retryAfterSeconds: number;
    constructor(retryAfterSeconds: number) {
      super("Rate limit exceeded");
      this.name = "RateLimitError";
      this.retryAfterSeconds = retryAfterSeconds;
    }
  },
}));

vi.mock("@/lib/credits", () => ({
  studentTaskCostEstimateForSkills: vi.fn(() => ({
    key: "study_coach" as const,
    label: "Study Coach",
    estimatedCredits: 36,
    minCredits: 36,
    maxCredits: 90,
  })),
  agentCategoryFromSkills: vi.fn(() => "chat"),
  requireMinimumBalance: mocks.requireMinimumBalance,
  chargeExecutionForMeasurement: mocks.chargeExecutionForMeasurement,
  InsufficientCreditsError: class InsufficientCreditsError extends Error {
    readonly requiredCredits: number;
    readonly availableCredits: number;
    constructor(message: string, requiredCredits = 36, availableCredits = 0) {
      super(message);
      this.name = "InsufficientCreditsError";
      this.requiredCredits = requiredCredits;
      this.availableCredits = availableCredits;
    }
  },
}));

vi.mock("@/lib/credit-outcomes", () => ({
  chargedCreditOutcome: vi.fn(() => ({
    status: "charged",
    charged: 10,
    refunded: 0,
    balanceAfter: 2490,
    message: "Task complete — 10 credits used. 2,490 credits left.",
  })),
  insufficientCreditsOutcome: vi.fn((input) => ({
    status: "not_charged",
    charged: 0,
    refunded: 0,
    balanceAfter: input.availableCredits,
    requiredCredits: input.requiredCredits,
    message: "Insufficient credits",
  })),
  notChargedCreditOutcome: vi.fn(() => ({
    status: "not_charged",
    charged: 0,
    refunded: 0,
    balanceAfter: 2490,
    message: "Task not charged",
  })),
}));

import { runAgentMeasured } from "@/lib/runtime";
import { recordExecution } from "@/lib/usage-recorder";
import { chargeExecutionForMeasurement, InsufficientCreditsError } from "@/lib/credits";
import type { ExecutionMeasurement } from "@/lib/types";
import { POST } from "./route";

const agent = {
  id: "agent-1",
  name: "Study Coach",
  emoji: "📘",
  tagline: "Coach",
  instructions:
    "You are a patient study coach. Explain concepts clearly and briefly.",
  skills: ["chat"] as const,
  theme: "midnight" as const,
  createdAt: 0,
};

function measurement(
  overrides: Partial<ExecutionMeasurement> = {}
): ExecutionMeasurement {
  return {
    executionId: "exec-1",
    ok: true,
    taskSuccess: true,
    reply: "Hello!",
    artifacts: [],
    usage: {
      calls: [],
      totalPromptTokens: null,
      totalCandidatesTokens: null,
      totalTokens: 100,
      totalCachedTokens: null,
      totalThoughtsTokens: null,
      usageComplete: true,
      cachedUsageComplete: false,
      thoughtsUsageComplete: false,
      callsComplete: 0,
      callsWithUsage: 0,
      callsWithoutUsage: 0,
      modelBreakdown: {},
    },
    failedCalls: [],
    error: null,
    durationMs: 10,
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
      messageChars: 6,
      agentInstructionsChars: 60,
      replyChars: 6,
      replyWords: 1,
      outputShape: { replyWords: 1, skills: ["chat"] },
    },
    ...overrides,
  };
}

function request() {
  return new NextRequest("http://localhost/api/guest/chat/agent-1", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      agent,
      history: [],
      uploads: [],
      message: "Hello",
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.getApiKey.mockResolvedValue("test-key");
  mocks.getGuestFromRequest.mockResolvedValue({
    sessionId: "sess-1",
    guest: {
      id: "guest-1",
      name: "Guest",
      email: "guest-1@guests.writedown.local",
      createdAt: Date.now(),
      credits: 2500,
      guest: true,
    },
  });
  mocks.getGuestRateLimitConfig.mockResolvedValue({
    requestsPerMinute: 30,
    windowMs: 60_000,
  });
  mocks.requireMinimumBalance.mockResolvedValue(undefined);
  mocks.chargeExecutionForMeasurement.mockResolvedValue({
    amount: 10,
    duplicate: false,
    balanceAfter: 2490,
    charged: 10,
  });
  mocks.recordExecution.mockResolvedValue(undefined);
});

describe("guest chat route", () => {
  it("returns chat payload with credit outcome and records measurement", async () => {
    mocks.runAgentMeasured.mockResolvedValue(measurement());

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      "artifacts",
      "credit",
      "messages",
      "reply",
    ]);
    expect(body.credit).toMatchObject({
      status: "charged",
      charged: 10,
      refunded: 0,
    });
    expect(JSON.stringify(body)).not.toContain("usage");
    expect(JSON.stringify(body)).not.toContain("executionId");
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          executionKind: "student_task",
          surface: "guest",
        }),
        outcome: expect.objectContaining({
          taskSuccess: true,
          responseDelivered: true,
          persistenceSuccess: null,
        }),
      })
    );
  });

  it("rejects when guest session is missing", async () => {
    mocks.getGuestFromRequest.mockResolvedValue(null);

    const response = await POST(request());
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: "Invalid or missing guest session." });
    expect(runAgentMeasured).not.toHaveBeenCalled();
    expect(chargeExecutionForMeasurement).not.toHaveBeenCalled();
  });

  it("rejects when guest has insufficient credits before Gemini executes", async () => {
    mocks.requireMinimumBalance.mockRejectedValue(
      new InsufficientCreditsError("Insufficient credits", 36, 10)
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(402);
    expect(body.code).toBe("INSUFFICIENT_CREDITS");
    expect(body.credit).toMatchObject({
      status: "not_charged",
      charged: 0,
      requiredCredits: 36,
      balanceAfter: 10,
    });
    expect(runAgentMeasured).not.toHaveBeenCalled();
    expect(chargeExecutionForMeasurement).not.toHaveBeenCalled();
  });

  it("does not charge credits when execution fails", async () => {
    mocks.runAgentMeasured.mockResolvedValue(
      measurement({
        ok: false,
        taskSuccess: false,
        reply: null,
        error: new Error("The AI is unavailable."),
      })
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({ error: "The AI is unavailable." });
    expect(JSON.stringify(body)).not.toContain("usage");
    expect(chargeExecutionForMeasurement).not.toHaveBeenCalled();
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: expect.objectContaining({
          taskSuccess: false,
          responseDelivered: false,
        }),
      })
    );
  });

  it("handles insufficient credits after execution gracefully", async () => {
    mocks.runAgentMeasured.mockResolvedValue(measurement());
    mocks.chargeExecutionForMeasurement.mockRejectedValue(
      new InsufficientCreditsError("Insufficient credits", 100, 10)
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(402);
    expect(body.code).toBe("INSUFFICIENT_CREDITS");
    expect(body.credit).toMatchObject({
      status: "not_charged",
      charged: 0,
      requiredCredits: 100,
      balanceAfter: 10,
    });
  });

  it("validates message length", async () => {
    const longRequest = new NextRequest("http://localhost/api/guest/chat/agent-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agent,
        history: [],
        uploads: [],
        message: "x".repeat(8001),
      }),
    });

    const response = await POST(longRequest);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Message is too long.");
  });

  it("validates history length", async () => {
    const longHistory = new NextRequest("http://localhost/api/guest/chat/agent-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agent,
        history: Array(13).fill({ role: "user", content: "hi" }),
        uploads: [],
        message: "Hello",
      }),
    });

    const response = await POST(longHistory);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Conversation history is too long.");
  });

  it("validates upload count and size", async () => {
    const tooManyUploads = new NextRequest("http://localhost/api/guest/chat/agent-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agent,
        history: [],
        uploads: Array(4).fill({ filename: "a.txt", content: "x" }),
        message: "Hello",
      }),
    });

    const response = await POST(tooManyUploads);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Too many uploads.");

    const largeUpload = new NextRequest("http://localhost/api/guest/chat/agent-1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agent,
        history: [],
        uploads: [{ filename: "a.txt", content: "x".repeat(6001) }],
        message: "Hello",
      }),
    });

    const response2 = await POST(largeUpload);
    expect(response2.status).toBe(400);
    const body2 = await response2.json();
    expect(body2.error).toBe("Upload content is too large.");
  });

  it("applies rate limit per IP", async () => {
    const { checkRateLimit, RateLimitError } = await import("@/lib/rate-limit");
    mocks.checkRateLimit.mockImplementation(() => {
      throw new RateLimitError(30);
    });

    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });
});
