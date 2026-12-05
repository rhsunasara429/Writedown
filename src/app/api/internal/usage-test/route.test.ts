import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  getApiKey: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: vi.fn(),
}));

vi.mock("@/lib/runtime", () => ({
  runAgentMeasured: vi.fn(),
}));

vi.mock("@/lib/agent-factory", () => ({
  designAgentMeasured: vi.fn(),
}));

vi.mock("@/lib/usage-recorder", () => ({
  recordExecution: vi.fn(),
}));

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getApiKey } from "@/lib/api";
import { getDb } from "@/db";
import { designAgentMeasured } from "@/lib/agent-factory";
import { runAgentMeasured } from "@/lib/runtime";
import { recordExecution } from "@/lib/usage-recorder";
import type { ExecutionMeasurement } from "@/lib/types";
import { POST } from "./route";

const TOKEN = "test-token";

const validTaskBody = {
  kind: "student_task",
  scenarioId: "SA-S",
  complexity: "simple",
  repetition: 1,
  batchId: "batch-test",
  requestedScope: { minWords: 10 },
  agent: {
    name: "Study Coach",
    instructions:
      "You are a patient study coach. Explain concepts clearly and briefly.",
    skills: ["chat"],
  },
  message: "Explain photosynthesis briefly.",
};

const validCreationBody = {
  kind: "agent_creation",
  scenarioId: "AC-S",
  complexity: "simple",
  repetition: 1,
  batchId: "batch-test",
  requestedScope: { requiredSkills: ["chat"] },
  description: "Create a friendly study coach for first-year students.",
};

function measurement(): ExecutionMeasurement {
  return {
    executionId: "exec-test",
    ok: true,
    taskSuccess: true,
    reply: "A short answer.",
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
    durationMs: 25,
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
      messageChars: 30,
      agentInstructionsChars: 60,
      replyChars: 100,
      replyWords: 20,
      outputShape: { replyWords: 20, skills: ["chat"] },
    },
  };
}

function request(body: unknown, token = TOKEN): NextRequest {
  return new NextRequest("http://localhost/api/internal/usage-test", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function env(values: Record<string, string | undefined>) {
  vi.mocked(getCloudflareContext).mockResolvedValue({
    env: values,
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.USAGE_MEASUREMENT_ENV = "local";
  env({ USAGE_TEST_TOKEN: TOKEN, USAGE_TEST_ENV: "local" });
  vi.mocked(getApiKey).mockResolvedValue("test-gemini-key");
  vi.mocked(getDb).mockResolvedValue({} as never);
  vi.mocked(recordExecution).mockResolvedValue(undefined);
});

afterEach(() => {
  delete process.env.USAGE_MEASUREMENT_ENV;
});

describe("internal usage-test endpoint", () => {
  it("returns 404 when the token is not configured", async () => {
    env({ USAGE_TEST_ENV: "local" });

    const response = await POST(request(validTaskBody));

    expect(response.status).toBe(404);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });

  it("returns 404 when the environment marker is missing", async () => {
    env({ USAGE_TEST_TOKEN: TOKEN });

    const response = await POST(request(validTaskBody));

    expect(response.status).toBe(404);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });

  it("returns 404 when USAGE_MEASUREMENT_ENV is production", async () => {
    process.env.USAGE_MEASUREMENT_ENV = "production";

    const response = await POST(request(validTaskBody));

    expect(response.status).toBe(404);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });

  it("returns 404 for a wrong bearer token", async () => {
    const response = await POST(request(validTaskBody, "wrong-token"));

    expect(response.status).toBe(404);
    expect(runAgentMeasured).not.toHaveBeenCalled();
    expect(recordExecution).not.toHaveBeenCalled();
  });

  it("runs a student task and returns only minimal fields", async () => {
    vi.mocked(runAgentMeasured).mockResolvedValue(measurement());

    const response = await POST(request(validTaskBody));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      "executionId",
      "ok",
      "scopeSuccess",
      "shape",
      "taskSuccess",
    ]);
    expect(body).toMatchObject({
      ok: true,
      taskSuccess: true,
      scopeSuccess: true,
    });
    expect(typeof body.executionId).toBe("string");
    expect(JSON.stringify(body)).not.toContain("token");
    expect(JSON.stringify(body)).not.toContain("model");
    expect(runAgentMeasured).toHaveBeenCalledTimes(1);
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          executionId: body.executionId,
        }),
      })
    );
  });

  it("records agent creation separately and returns minimal fields", async () => {
    vi.mocked(designAgentMeasured).mockResolvedValue({
      ok: true,
      spec: {
        name: "Study Coach",
        emoji: "📘",
        tagline: "Coach",
        instructions:
          "You are a patient study coach. Explain concepts clearly and briefly.",
        skills: ["chat"],
        theme: "midnight",
      },
      usage: null,
      failedCalls: [],
      error: null,
      durationMs: 15,
      outputValid: true,
    });

    const response = await POST(request(validCreationBody));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      "executionId",
      "ok",
      "scopeSuccess",
      "shape",
      "taskSuccess",
    ]);
    expect(designAgentMeasured).toHaveBeenCalledTimes(1);
    expect(recordExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          executionKind: "agent_creation",
          surface: "internal_test",
          source: "controlled_test",
        }),
      })
    );
  });

  it("rejects invalid input with a 400", async () => {
    const response = await POST(
      request({ ...validTaskBody, message: "" })
    );

    expect(response.status).toBe(400);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });

  it("rejects oversized bodies with a 413", async () => {
    const response = await POST(
      request({
        ...validTaskBody,
        message: "x".repeat(140 * 1024),
      })
    );

    expect(response.status).toBe(413);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });

  it("returns 503 when the Gemini key is unavailable", async () => {
    vi.mocked(getApiKey).mockResolvedValue("");

    const response = await POST(request(validTaskBody));

    expect(response.status).toBe(503);
    expect(runAgentMeasured).not.toHaveBeenCalled();
  });
});
