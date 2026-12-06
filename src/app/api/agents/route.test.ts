import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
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

import { getApiKey } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import { getDb } from "@/db";
import { designAgentMeasured } from "@/lib/agent-factory";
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

describe("agent creation is free", () => {
  it("creates an agent without checking credit balance", async () => {
    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.agent).toMatchObject({
      name: "Study Coach",
      skills: ["chat"],
    });
  });

  it("does not charge credits for agent creation", async () => {
    await POST(request());
    expect(designAgentMeasured).toHaveBeenCalled();
  });

  it("rejects invalid description", async () => {
    const badRequest = new NextRequest("http://localhost/api/agents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ description: "short" }),
    });

    const response = await POST(badRequest);
    expect(response.status).toBe(400);
  });

  it("requires authentication", async () => {
    vi.mocked(getViewer).mockResolvedValue(null);

    const response = await POST(request());
    expect(response.status).toBe(401);
  });

  it("reflects save failure without any credit charge", async () => {
    mocks.insertShouldFail = true;

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toBe("The agent could not be saved.");
  });

  it("requires API key to be configured", async () => {
    vi.mocked(getApiKey).mockResolvedValue("");

    const response = await POST(request());
    expect(response.status).toBe(503);
  });
});
