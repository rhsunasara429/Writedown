import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => {
  class RateLimitError extends Error {
    retryAfterSeconds: number;
    constructor(retryAfterSeconds = 30) {
      super("Too many requests. Please wait a moment and try again.");
      this.name = "RateLimitError";
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }
  return {
    RateLimitError,
    designAgentMeasured: vi.fn(),
    recordExecution: vi.fn(),
    getGuestFromRequest: vi.fn(),
    getGuestRateLimitConfig: vi.fn(),
    checkRateLimit: vi.fn(),
    getApiKey: vi.fn(),
    jsonError: (message: string, status = 400) =>
      new Response(JSON.stringify({ error: message }), {
        status,
        headers: { "content-type": "application/json" },
      }),
  };
});

vi.mock("@/lib/api", () => ({
  getApiKey: mocks.getApiKey,
  jsonError: mocks.jsonError,
}));

vi.mock("@/lib/agent-factory", () => ({
  designAgentMeasured: mocks.designAgentMeasured,
}));

vi.mock("@/lib/usage-recorder", () => ({
  recordExecution: mocks.recordExecution,
}));

vi.mock("@/lib/guest-auth", () => ({
  getGuestFromRequest: mocks.getGuestFromRequest,
}));

vi.mock("@/lib/rate-limit", () => ({
  getGuestRateLimitConfig: mocks.getGuestRateLimitConfig,
  checkRateLimit: mocks.checkRateLimit,
  RateLimitError: mocks.RateLimitError,
}));

import { designAgentMeasured } from "@/lib/agent-factory";
import { recordExecution } from "@/lib/usage-recorder";
import { POST } from "./route";

const spec = {
  name: "Study Coach",
  emoji: "📘",
  tagline: "Coach",
  instructions:
    "You are a patient study coach. Explain concepts clearly and briefly.",
  skills: ["chat" as const],
  theme: "midnight" as const,
};

function request(description = "Create a friendly study coach for students.") {
  return new NextRequest("http://localhost/api/guest/design", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ description }),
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
    requestsPerMinute: 10,
    windowMs: 60_000,
  });
  mocks.recordExecution.mockResolvedValue(undefined);
});

describe("guest design route", () => {
  it("returns only the existing agent payload", async () => {
    mocks.designAgentMeasured.mockResolvedValue({
      ok: true,
      spec,
      usage: null,
      failedCalls: [],
      error: null,
      durationMs: 10,
      outputValid: true,
    });

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Object.keys(body)).toEqual(["agent"]);
    expect(JSON.stringify(body)).not.toContain("usage");
    expect(JSON.stringify(body)).not.toContain("executionId");
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          executionKind: "agent_creation",
          surface: "guest",
        }),
        outcome: expect.objectContaining({
          taskSuccess: true,
          responseDelivered: true,
        }),
      })
    );
  });

  it("requires a guest session", async () => {
    mocks.getGuestFromRequest.mockResolvedValue(null);

    const response = await POST(request());
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: "Invalid or missing guest session." });
    expect(designAgentMeasured).not.toHaveBeenCalled();
  });

  it("records a failed creation and keeps the response free of usage data", async () => {
    mocks.designAgentMeasured.mockResolvedValue({
      ok: false,
      spec: null,
      usage: null,
      failedCalls: [],
      error: new Error("The agent designer returned an invalid spec."),
      durationMs: 10,
      outputValid: false,
    });

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({
      error: "The agent designer returned an invalid spec.",
    });
    expect(JSON.stringify(body)).not.toContain("usage");
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: expect.objectContaining({
          taskSuccess: false,
          responseDelivered: false,
        }),
      })
    );
  });

  it("rejects invalid description length", async () => {
    const response = await POST(request("short"));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Describe your agent in a few more words.");
  });

  it("applies design rate limit", async () => {
    mocks.checkRateLimit.mockImplementation(() => {
      throw new mocks.RateLimitError(30);
    });

    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(designAgentMeasured).not.toHaveBeenCalled();
  });
});