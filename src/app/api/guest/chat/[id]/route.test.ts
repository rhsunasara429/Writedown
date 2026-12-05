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

vi.mock("@/lib/runtime", () => ({
  runAgentMeasured: vi.fn(),
}));

vi.mock("@/lib/usage-recorder", () => ({
  recordExecution: vi.fn(),
}));

import { getApiKey } from "@/lib/api";
import { runAgentMeasured } from "@/lib/runtime";
import { recordExecution } from "@/lib/usage-recorder";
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
      totalTokens: null,
      totalCachedTokens: null,
      totalThoughtsTokens: null,
      usageComplete: false,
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
  vi.mocked(getApiKey).mockResolvedValue("test-key");
  vi.mocked(recordExecution).mockResolvedValue(undefined);
});

describe("guest chat route", () => {
  it("returns only the existing chat payload and records measurement", async () => {
    vi.mocked(runAgentMeasured).mockResolvedValue(measurement());

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      "artifacts",
      "messages",
      "reply",
    ]);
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

  it("records a failed execution without leaking usage metadata", async () => {
    vi.mocked(runAgentMeasured).mockResolvedValue(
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
