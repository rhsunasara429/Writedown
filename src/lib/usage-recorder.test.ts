import { afterEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/db";
import type {
  ExecutionMeasurement,
  ExecutionMetrics,
  GeminiFailedCall,
  GeminiUsage,
  MeasurementContext,
} from "./types";
import { buildMeasurementRows, recordExecution } from "./usage-recorder";

const CANARY = "CANARY_USAGE_TEST_DO_NOT_STORE_7f3a";

function context(overrides: Partial<MeasurementContext> = {}): MeasurementContext {
  return {
    executionId: "exec-1",
    startedAt: 1_700_000_000_000,
    source: "controlled_test",
    environment: "test",
    executionKind: "student_task",
    surface: "internal_test",
    scenarioId: "SA-S",
    complexity: "simple",
    repetition: 1,
    batchId: "batch-1",
    retryOf: null,
    isWarmup: false,
    requestedScope: { minWords: 50 },
    agentSkills: ["chat"],
    agentInstructionsChars: 100,
    messageChars: 40,
    ...overrides,
  };
}

function usage(overrides: Partial<GeminiUsage> = {}): GeminiUsage {
  return {
    model: "gemini-3.5-flash-lite",
    promptTokens: 10,
    candidatesTokens: 5,
    totalTokens: 15,
    cachedTokens: 0,
    thoughtsTokens: 0,
    usageAvailable: true,
    fallbackAttempts: [],
    callType: "chat",
    callIndex: 0,
    durationMs: 20,
    attempts: [],
    responseChars: 12,
    outputValid: null,
    ...overrides,
  };
}

function metrics(overrides: Partial<ExecutionMetrics> = {}): ExecutionMetrics {
  return {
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
    messageChars: 40,
    agentInstructionsChars: 100,
    replyChars: 20,
    replyWords: 4,
    outputShape: { replyWords: 4, skills: ["chat"] },
    ...overrides,
  };
}

function measurement(
  overrides: Partial<ExecutionMeasurement> = {}
): ExecutionMeasurement {
  return {
    executionId: "exec-1",
    ok: true,
    taskSuccess: true,
    reply: "A short synthetic reply.",
    artifacts: [],
    usage: {
      calls: [usage()],
      totalPromptTokens: 10,
      totalCandidatesTokens: 5,
      totalTokens: 15,
      totalCachedTokens: 0,
      totalThoughtsTokens: 0,
      usageComplete: true,
      cachedUsageComplete: true,
      thoughtsUsageComplete: true,
      callsComplete: 1,
      callsWithUsage: 1,
      callsWithoutUsage: 0,
      modelBreakdown: {
        "gemini-3.5-flash-lite": { calls: 1, tokens: 15 },
      },
    },
    failedCalls: [],
    error: null,
    durationMs: 500,
    metrics: metrics(),
    ...overrides,
  };
}

function failedCall(overrides: Partial<GeminiFailedCall> = {}): GeminiFailedCall {
  return {
    callIndex: 1,
    callType: "deck_design",
    attempts: [
      {
        model: "gemini-3.5-flash-lite",
        error: "gemini-3.5-flash-lite: 503",
        errorCategory: "unavailable",
        httpStatus: 503,
        durationMs: 30,
      },
    ],
    durationMs: 30,
    errorCategory: "unavailable",
    httpStatus: 503,
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("buildMeasurementRows", () => {
  it("stores successful call totals and never invents missing counts", () => {
    const rows = buildMeasurementRows({
      context: context(),
      measurement: measurement({
        usage: {
          calls: [usage({ candidatesTokens: null, totalTokens: null })],
          totalPromptTokens: 10,
          totalCandidatesTokens: null,
          totalTokens: null,
          totalCachedTokens: 0,
          totalThoughtsTokens: 0,
          usageComplete: false,
          cachedUsageComplete: true,
          thoughtsUsageComplete: true,
          callsComplete: 0,
          callsWithUsage: 1,
          callsWithoutUsage: 0,
          modelBreakdown: {
            "gemini-3.5-flash-lite": { calls: 1, tokens: null },
          },
        },
      }),
      outcome: {
        taskSuccess: true,
        responseDelivered: true,
        persistenceSuccess: null,
      },
    });

    expect(rows.execution.totalPromptTokens).toBe(10);
    expect(rows.execution.totalCandidatesTokens).toBeNull();
    expect(rows.execution.totalTokens).toBeNull();
    expect(rows.execution.usageComplete).toBe(0);
    expect(rows.execution.callsComplete).toBe(0);
    expect(rows.calls[0]).toMatchObject({
      success: 1,
      promptTokens: 10,
      candidatesTokens: null,
      totalTokens: null,
      usageAvailable: 1,
      usageComplete: 0,
    });
  });

  it("keeps failed-call usage on the failed call and out of execution totals", () => {
    const failed = failedCall({
      usage: usage({
        callIndex: 1,
        callType: "deck_design",
        promptTokens: 30,
        candidatesTokens: 10,
        totalTokens: 40,
        outputValid: false,
      }),
    });

    const rows = buildMeasurementRows({
      context: context(),
      measurement: measurement({
        failedCalls: [failed],
        metrics: metrics({ toolErrors: 1 }),
      }),
      outcome: {
        taskSuccess: true,
        responseDelivered: true,
        persistenceSuccess: null,
      },
    });

    expect(rows.execution.totalTokens).toBe(15);
    expect(rows.execution.successfulCalls).toBe(1);
    expect(rows.execution.failedCalls).toBe(1);
    expect(rows.execution.failedAttempts).toBe(1);
    expect(rows.calls).toHaveLength(2);
    expect(rows.calls[1]).toMatchObject({
      callIndex: 1,
      callType: "deck_design",
      success: 0,
      totalTokens: 40,
      errorCategory: "unavailable",
      errorCode: "503",
    });
    expect(rows.attempts).toHaveLength(1);
    expect(rows.attempts[0]).toMatchObject({
      callIndex: 1,
      attemptIndex: 0,
      model: "gemini-3.5-flash-lite",
      httpStatus: 503,
      errorCategory: "unavailable",
    });
  });

  it("records failed model attempts from successful fallback calls", () => {
    const rows = buildMeasurementRows({
      context: context(),
      measurement: measurement({
        usage: {
          ...measurement().usage,
          calls: [
            usage({
              model: "gemini-3.1-flash-lite",
              attempts: [
                {
                  model: "gemini-3.5-flash-lite",
                  error: "gemini-3.5-flash-lite: 503",
                  errorCategory: "unavailable",
                  httpStatus: 503,
                  durationMs: 12,
                },
              ],
            }),
          ],
        },
      }),
      outcome: {
        taskSuccess: true,
        responseDelivered: true,
        persistenceSuccess: null,
      },
    });

    expect(rows.execution.failedAttempts).toBe(1);
    expect(rows.execution.fallbackUsed).toBe(1);
    expect(rows.calls[0]).toMatchObject({
      model: "gemini-3.1-flash-lite",
      attemptCount: 2,
      failedAttemptCount: 1,
      fallbackUsed: 1,
      success: 1,
    });
    expect(rows.attempts[0]).toMatchObject({
      model: "gemini-3.5-flash-lite",
      attemptIndex: 0,
    });
  });

  it("marks invalid design output without treating the call as failed", () => {
    const rows = buildMeasurementRows({
      context: context(),
      measurement: measurement({
        usage: {
          ...measurement().usage,
          calls: [
            usage({
              callIndex: 1,
              callType: "deck_design",
              outputValid: false,
            }),
          ],
        },
      }),
      outcome: {
        taskSuccess: true,
        responseDelivered: true,
        persistenceSuccess: null,
      },
    });

    expect(rows.calls[0]).toMatchObject({
      success: 1,
      outputValid: 0,
      callType: "deck_design",
      errorCategory: null,
    });
  });

  it("never stores prompts, replies, uploads, instructions, or canaries", () => {
    const canaryMeasurement = measurement({
      reply: `Synthetic reply containing ${CANARY}`,
      artifacts: [
        {
          kind: "pptx",
          deck: {
            title: `Deck ${CANARY}`,
            slides: [
              {
                layout: "bullets",
                title: `Slide ${CANARY}`,
                bullets: [`Upload content ${CANARY}`],
                notes: `Instruction content ${CANARY}`,
              },
            ],
          },
        },
      ],
      metrics: metrics({
        outputShape: { contentSlides: 1, slides: 2, skills: ["ppt"] },
      }),
    });

    const rows = buildMeasurementRows({
      context: context({
        agentSkills: ["ppt"],
        requestedScope: { minSlides: 1 },
      }),
      measurement: canaryMeasurement,
      outcome: {
        taskSuccess: true,
        responseDelivered: true,
        persistenceSuccess: true,
      },
    });

    expect(JSON.stringify(rows)).not.toContain(CANARY);
  });

  it("classifies execution errors into categories without storing messages", () => {
    const rows = buildMeasurementRows({
      context: context(),
      measurement: measurement({
        ok: false,
        taskSuccess: false,
        reply: null,
        error: new Error(`invalid outline ${CANARY}`),
      }),
      outcome: {
        taskSuccess: false,
        responseDelivered: false,
        persistenceSuccess: null,
      },
      error: new Error(`invalid outline ${CANARY}`),
    });

    expect(rows.execution.errorCategory).toBe("invalid_output");
    expect(rows.execution.errorCode).toBe("invalid_output");
    expect(JSON.stringify(rows)).not.toContain(CANARY);
  });
});

describe("recordExecution", () => {
  it("is fail-open and logs only compact, non-content fields", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = {
      insert: () => {
        throw new Error(`database failure ${CANARY}`);
      },
    } as unknown as Database;

    await expect(
      recordExecution({
        context: context(),
        measurement: measurement(),
        outcome: {
          taskSuccess: true,
          responseDelivered: true,
          persistenceSuccess: null,
        },
        db,
      })
    ).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = String(errorSpy.mock.calls[0][0]);
    expect(logged).toContain("usage_record_failed");
    expect(logged).toContain("exec-1");
    expect(logged).not.toContain(CANARY);
    expect(logged).not.toContain("database failure");
  });

  it("batches execution, call and attempt rows in one write", async () => {
    const batches: unknown[][] = [];
    const db = {
      insert: () => ({
        values: (row: unknown) => ({ row }),
      }),
      batch: async (statements: unknown[]) => {
        batches.push(statements);
      },
    } as unknown as Database;

    await recordExecution({
      context: context(),
      measurement: measurement({ failedCalls: [failedCall()] }),
      outcome: {
        taskSuccess: true,
        responseDelivered: true,
        persistenceSuccess: null,
      },
      db,
    });

    expect(batches).toHaveLength(1);
    expect(batches[0]).toHaveLength(4);
  });
});
