import type { Database } from "@/db";
import { aiAttempts, aiCalls, aiExecutions } from "@/db/schema";
import {
  classifyError,
  hasCompleteUsage,
  sumTokenCounts,
} from "./usage-summary";
import type {
  ExecutionMeasurement,
  GeminiAttemptDetail,
  GeminiUsage,
  MeasurementContext,
  MeasurementOutcome,
} from "./types";

export interface RecordExecutionInput {
  context: MeasurementContext;
  measurement: ExecutionMeasurement;
  outcome: MeasurementOutcome;
  error?: unknown;
  /** Existing route database handle. Omit to resolve one lazily. */
  db?: Database;
  appVersion?: string | null;
  promptVersion?: string | null;
}

export interface MeasurementRows {
  execution: typeof aiExecutions.$inferInsert;
  calls: (typeof aiCalls.$inferInsert)[];
  attempts: (typeof aiAttempts.$inferInsert)[];
}

function bit(value: boolean): number {
  return value ? 1 : 0;
}

function nullableBit(value: boolean | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return value ? 1 : 0;
}

function resolveCallIndexes(
  successfulCalls: GeminiUsage[],
  failedCalls: ExecutionMeasurement["failedCalls"]
): {
  entries: {
    index: number;
    call: GeminiUsage | null;
    failed: ExecutionMeasurement["failedCalls"][number] | null;
  }[];
} {
  const used = new Set<number>();
  const entries: {
    index: number;
    call: GeminiUsage | null;
    failed: ExecutionMeasurement["failedCalls"][number] | null;
  }[] = [];

  const reserve = (preferred: number | undefined): number => {
    let index = preferred ?? 0;
    while (used.has(index)) index += 1;
    used.add(index);
    return index;
  };

  for (const call of successfulCalls) {
    entries.push({ index: reserve(call.callIndex), call, failed: null });
  }
  for (const failed of failedCalls) {
    entries.push({
      index: reserve(failed.callIndex),
      call: null,
      failed,
    });
  }

  entries.sort((a, b) => a.index - b.index);
  return { entries };
}

function buildAttemptRows(
  executionId: string,
  callIndex: number,
  attempts: GeminiAttemptDetail[],
  createdAt: number
): (typeof aiAttempts.$inferInsert)[] {
  return attempts.map((attempt, attemptIndex) => ({
    id: crypto.randomUUID(),
    executionId,
    callIndex,
    attemptIndex,
    model: attempt.model,
    errorCategory: attempt.errorCategory,
    httpStatus: attempt.httpStatus,
    durationMs: attempt.durationMs,
    promptTokens: attempt.usage?.promptTokens ?? null,
    candidatesTokens: attempt.usage?.candidatesTokens ?? null,
    totalTokens: attempt.usage?.totalTokens ?? null,
    cachedTokens: attempt.usage?.cachedTokens ?? null,
    thoughtsTokens: attempt.usage?.thoughtsTokens ?? null,
    usageAvailable: bit(Boolean(attempt.usage?.usageAvailable)),
    createdAt,
  }));
}

export function buildMeasurementRows(
  input: RecordExecutionInput
): MeasurementRows {
  const { context, measurement, outcome } = input;
  const startedAt = context.startedAt;
  const durationMs = Math.max(0, measurement.durationMs);
  const finishedAt = startedAt + durationMs;

  const successfulCalls = measurement.usage.calls;
  const failedCalls = measurement.failedCalls;

  const models = [
    ...new Set([
      ...successfulCalls.map((call) => call.model),
      ...failedCalls
        .map(
          (failed) =>
            failed.usage?.model ??
            failed.attempts[failed.attempts.length - 1]?.model
        )
        .filter((model): model is string => Boolean(model)),
    ]),
  ];
  const failedAttempts =
    successfulCalls.reduce(
      (total, call) => total + (call.attempts?.length ?? 0),
      0
    ) +
    failedCalls.reduce(
      (total, failed) => total + failed.attempts.length,
      0
    );
  const fallbackUsed =
    successfulCalls.some((call) => (call.attempts?.length ?? 0) > 0) ||
    failedCalls.some((failed) => failed.attempts.length > 1);

  const callsWithUsage = successfulCalls.filter(
    (call) => call.usageAvailable
  ).length;
  const callsComplete = successfulCalls.filter(hasCompleteUsage).length;
  const cachedUsageComplete =
    successfulCalls.length > 0 &&
    successfulCalls.every((call) => call.cachedTokens !== null);
  const thoughtsUsageComplete =
    successfulCalls.length > 0 &&
    successfulCalls.every((call) => call.thoughtsTokens !== null);

  const sourceError = input.error ?? measurement.error;
  const classified = sourceError ? classifyError(sourceError) : null;

  const execution: typeof aiExecutions.$inferInsert = {
    id: context.executionId,
    createdAt: startedAt,
    finishedAt,
    durationMs,
    source: context.source,
    environment: context.environment,
    batchId: context.batchId ?? null,
    scenarioId: context.scenarioId ?? null,
    complexity: context.complexity ?? null,
    repetition: context.repetition ?? null,
    retryOf: context.retryOf ?? null,
    isWarmup: bit(Boolean(context.isWarmup)),
    executionKind: context.executionKind,
    surface: context.surface,
    agentSkills: JSON.stringify(context.agentSkills),
    agentInstructionsChars:
      context.agentInstructionsChars ??
      measurement.metrics.agentInstructionsChars,
    messageChars: context.messageChars ?? measurement.metrics.messageChars,
    historyMessages: measurement.metrics.historyMessages,
    historyChars: measurement.metrics.historyChars,
    uploadCount: measurement.metrics.uploadCount,
    uploadChars: measurement.metrics.uploadChars,
    steps: measurement.metrics.steps,
    toolCalls: measurement.metrics.toolCalls,
    toolErrors: measurement.metrics.toolErrors,
    searchCalls: measurement.metrics.searchCalls,
    searchResults: measurement.metrics.searchResults,
    artifactCount: measurement.artifacts.length,
    replyChars: measurement.metrics.replyChars,
    replyWords: measurement.metrics.replyWords,
    replySource: measurement.metrics.replySource,
    hitStepLimit: bit(measurement.metrics.hitStepLimit),
    taskSuccess: bit(outcome.taskSuccess),
    scopeSuccess: nullableBit(outcome.scopeSuccess),
    responseDelivered: bit(outcome.responseDelivered),
    persistenceSuccess: nullableBit(outcome.persistenceSuccess),
    errorCategory: classified?.category ?? null,
    errorCode: classified?.code ?? null,
    models: JSON.stringify(models),
    successfulCalls: successfulCalls.length,
    failedCalls: failedCalls.length,
    failedAttempts,
    fallbackUsed: bit(fallbackUsed),
    callsWithUsage,
    callsWithoutUsage: successfulCalls.length - callsWithUsage,
    callsComplete,
    usageComplete: bit(measurement.usage.usageComplete),
    totalPromptTokens: sumTokenCounts(
      successfulCalls.map((call) => call.promptTokens)
    ),
    totalCandidatesTokens: sumTokenCounts(
      successfulCalls.map((call) => call.candidatesTokens)
    ),
    totalTokens: sumTokenCounts(
      successfulCalls.map((call) => call.totalTokens)
    ),
    totalCachedTokens: sumTokenCounts(
      successfulCalls.map((call) => call.cachedTokens)
    ),
    totalThoughtsTokens: sumTokenCounts(
      successfulCalls.map((call) => call.thoughtsTokens ?? null)
    ),
    cachedUsageComplete: bit(cachedUsageComplete),
    thoughtsUsageComplete: bit(thoughtsUsageComplete),
    outputShape: measurement.metrics.outputShape
      ? JSON.stringify(measurement.metrics.outputShape)
      : null,
    requestedScope: context.requestedScope
      ? JSON.stringify(context.requestedScope)
      : null,
    measurementVersion: 1,
    appVersion: input.appVersion ?? process.env.NEXT_PUBLIC_APP_VERSION ?? null,
    promptVersion: input.promptVersion ?? "phase1",
  };

  const { entries } = resolveCallIndexes(successfulCalls, failedCalls);
  const calls: (typeof aiCalls.$inferInsert)[] = [];
  const attempts: (typeof aiAttempts.$inferInsert)[] = [];

  for (const entry of entries) {
    if (entry.call) {
      const call = entry.call;
      const failedAttemptsForCall = call.attempts ?? [];
      calls.push({
        id: crypto.randomUUID(),
        executionId: context.executionId,
        callIndex: entry.index,
        callType: call.callType ?? "chat",
        model: call.model,
        modelVersion: call.modelVersion ?? null,
        success: 1,
        outputValid: nullableBit(call.outputValid),
        finishReason: call.finishReason ?? null,
        blockReason: call.blockReason ?? null,
        promptTokens: call.promptTokens,
        candidatesTokens: call.candidatesTokens,
        totalTokens: call.totalTokens,
        cachedTokens: call.cachedTokens,
        thoughtsTokens: call.thoughtsTokens ?? null,
        usageAvailable: bit(call.usageAvailable),
        usageComplete: bit(hasCompleteUsage(call)),
        cachedUsageAvailable: bit(call.cachedTokens !== null),
        durationMs: call.durationMs ?? 0,
        attemptCount: failedAttemptsForCall.length + 1,
        failedAttemptCount: failedAttemptsForCall.length,
        fallbackUsed: bit(failedAttemptsForCall.length > 0),
        responseChars: call.responseChars ?? null,
        errorCategory: null,
        errorCode: null,
        createdAt: startedAt,
      });
      attempts.push(
        ...buildAttemptRows(
          context.executionId,
          entry.index,
          failedAttemptsForCall,
          startedAt
        )
      );
      continue;
    }

    const failed = entry.failed;
    if (!failed) continue;
    const usage = failed.usage;
    calls.push({
      id: crypto.randomUUID(),
      executionId: context.executionId,
      callIndex: entry.index,
      callType: failed.callType,
      model:
        usage?.model ??
        failed.attempts[failed.attempts.length - 1]?.model ??
        null,
      modelVersion: usage?.modelVersion ?? null,
      success: 0,
      outputValid: null,
      finishReason: usage?.finishReason ?? null,
      blockReason: usage?.blockReason ?? null,
      promptTokens: usage?.promptTokens ?? null,
      candidatesTokens: usage?.candidatesTokens ?? null,
      totalTokens: usage?.totalTokens ?? null,
      cachedTokens: usage?.cachedTokens ?? null,
      thoughtsTokens: usage?.thoughtsTokens ?? null,
      usageAvailable: bit(Boolean(usage?.usageAvailable)),
      usageComplete: bit(Boolean(usage && hasCompleteUsage(usage))),
      cachedUsageAvailable: bit(
        usage ? usage.cachedTokens !== null : false
      ),
      durationMs: failed.durationMs,
      attemptCount: failed.attempts.length,
      failedAttemptCount: failed.attempts.length,
      fallbackUsed: bit(failed.attempts.length > 1),
      responseChars: usage?.responseChars ?? null,
      errorCategory: failed.errorCategory,
      errorCode: failed.httpStatus?.toString() ?? failed.errorCategory,
      createdAt: startedAt,
    });
    attempts.push(
      ...buildAttemptRows(
        context.executionId,
        entry.index,
        failed.attempts,
        startedAt
      )
    );
  }

  return { execution, calls, attempts };
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

type Batch = Parameters<Database["batch"]>[0];

async function writeRows(db: Database, rows: MeasurementRows): Promise<void> {
  const statements: unknown[] = [
    db.insert(aiExecutions).values(rows.execution),
    ...rows.calls.map((row) => db.insert(aiCalls).values(row)),
    ...rows.attempts.map((row) => db.insert(aiAttempts).values(row)),
  ];

  for (const statementsChunk of chunk(statements, 50)) {
    if (!statementsChunk.length) continue;
    try {
      await db.batch(statementsChunk as unknown as Batch);
    } catch {
      // D1 batches are atomic; retrying the same chunk sequentially cannot
      // duplicate rows from that chunk. If a statement still fails, the outer
      // recorder catch logs it and the student request is unaffected.
      for (const statement of statementsChunk) {
        await statement;
      }
    }
  }
}

function logRecorderFailure(
  input: RecordExecutionInput,
  error: unknown
): void {
  // Never log provider messages, prompts, uploads, or API keys.
  console.error(
    JSON.stringify({
      event: "usage_record_failed",
      executionId: input.context.executionId,
      scenarioId: input.context.scenarioId ?? null,
      errorName: error instanceof Error ? error.name : "Unknown",
    })
  );
}

/**
 * Persists one execution and its calls/attempts. Fail-open by design: a
 * measurement failure must never change the student's response.
 */
export async function recordExecution(
  input: RecordExecutionInput
): Promise<void> {
  try {
    const db =
      input.db ?? (await (await import("@/db")).getDb());
    const rows = buildMeasurementRows(input);
    await writeRows(db, rows);
  } catch (error) {
    logRecorderFailure(input, error);
  }
}
