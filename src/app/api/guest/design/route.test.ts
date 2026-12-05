import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/api", () => ({
  getApiKey: vi.fn(),
  jsonError: (message: string, status = 400) =>
    new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "content-type": "application/json" },
    }),
}));

vi.mock("@/lib/agent-factory", () => ({
  designAgentMeasured: vi.fn(),
}));

vi.mock("@/lib/usage-recorder", () => ({
  recordExecution: vi.fn(),
}));

import { designAgentMeasured } from "@/lib/agent-factory";
import { getApiKey } from "@/lib/api";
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
  vi.mocked(getApiKey).mockResolvedValue("test-key");
  vi.mocked(recordExecution).mockResolvedValue(undefined);
});

describe("guest design route", () => {
  it("returns only the existing agent payload", async () => {
    vi.mocked(designAgentMeasured).mockResolvedValue({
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

  it("records a failed creation and keeps the response free of usage data", async () => {
    vi.mocked(designAgentMeasured).mockResolvedValue({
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
});
