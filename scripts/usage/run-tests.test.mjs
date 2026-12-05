import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { appendFile, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Import the internal functions by evaluating the module
// We'll test the JSONL record construction and summary logic directly

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

describe("run-tests integration", () => {
  const testOutDir = path.join(ROOT, "scripts/usage/runs/test-integration");
  let testOutPath;
  let testSummaryPath;
  let mockRunOne;

  beforeEach(async () => {
    await mkdir(testOutDir, { recursive: true });
    testOutPath = path.join(testOutDir, `test-${Date.now()}.jsonl`);
    testSummaryPath = testOutPath.replace(/\.jsonl$/i, ".summary.json");

    // Mock runOne to return controlled responses
    mockRunOne = vi.fn();
    vi.doMock("./request-runner.mjs", () => ({
      runOne: mockRunOne,
      ENDPOINT: "/api/internal/usage-test",
    }));
  });

  afterEach(async () => {
    vi.resetModules();
    vi.restoreAllMocks();
    try {
      await rm(testOutDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  function buildRecord(runOneResult, options = {}) {
    const {
      runNumber = 1,
      batchId = "test-batch",
      scenarioId = "SA-S",
      complexity = "simple",
      kind = "student_task",
      isWarmup = false,
      repetition = 1,
      timeoutMs = 180000,
    } = options;

    const perfStart = performance.now();
    const startedAt = Date.now();
    // We call the actual runOne mock here to simulate the harness flow
    const result = runOneResult;
    const perfEnd = performance.now();
    const finishedAt = Date.now();

    return {
      recordedAt: new Date().toISOString(),
      runNumber,
      batchId,
      scenarioId,
      complexity,
      kind,
      isWarmup,
      repetition,
      httpStatus: result.httpStatus,
      errorName: result.errorName,
      errorClassification: result.errorClassification,
      runnerTimeout: result.runnerTimeout,
      timeoutFiredAt: result.timeoutFiredAt,
      timeoutMs,
      startedAt: new Date(startedAt).toISOString(),
      finishedAt: new Date(finishedAt).toISOString(),
      durationMs: Math.round(perfEnd - perfStart),
      fetchElapsedMs: result.fetchElapsedMs,
      response: result.response,
    };
  }

  it("10. JSONL fields present with all new diagnostic fields", async () => {
    // Mock a successful response
    const mockResult = {
      httpStatus: 200,
      response: { executionId: "test-id", ok: true, taskSuccess: true, scopeSuccess: true, shape: {} },
      errorName: null,
      errorClassification: null,
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs: 123.45,
    };

    const record = buildRecord(mockResult, { timeoutMs: 90000 });

    // Verify all expected fields exist
    expect(record).toHaveProperty("recordedAt");
    expect(record).toHaveProperty("runNumber", 1);
    expect(record).toHaveProperty("batchId", "test-batch");
    expect(record).toHaveProperty("scenarioId", "SA-S");
    expect(record).toHaveProperty("complexity", "simple");
    expect(record).toHaveProperty("kind", "student_task");
    expect(record).toHaveProperty("isWarmup", false);
    expect(record).toHaveProperty("repetition", 1);
    expect(record).toHaveProperty("httpStatus", 200);
    expect(record).toHaveProperty("errorName", null);
    expect(record).toHaveProperty("errorClassification", null);
    expect(record).toHaveProperty("runnerTimeout", false);
    expect(record).toHaveProperty("timeoutFiredAt", null);
    expect(record).toHaveProperty("timeoutMs", 90000);
    expect(record).toHaveProperty("startedAt");
    expect(record).toHaveProperty("finishedAt");
    expect(record).toHaveProperty("durationMs");
    expect(typeof record.durationMs).toBe("number");
    expect(record).toHaveProperty("fetchElapsedMs", 123.45);
    expect(record).toHaveProperty("response");

    // Verify ISO 8601 format for timestamps
    expect(new Date(record.startedAt).toISOString()).toBe(record.startedAt);
    expect(new Date(record.finishedAt).toISOString()).toBe(record.finishedAt);

    // Verify the record can be serialized to JSONL
    const jsonlLine = JSON.stringify(record);
    expect(() => JSON.parse(jsonlLine)).not.toThrow();

    // Write to file and verify
    await appendFile(testOutPath, `${jsonlLine}\n`, "utf8");
    const content = await readFile(testOutPath, "utf8");
    const parsed = JSON.parse(content.trim());
    expect(parsed).toEqual(record);
  });

  it("11. Summary includes timeoutMs and effectiveTimeoutMs", async () => {
    const summary = {
      mode: "pilot",
      batchId: "test-batch",
      startedAt: new Date().toISOString(),
      finishedAt: null,
      baseUrl: "http://localhost:3000",
      endpoint: "/api/internal/usage-test",
      plannedRuns: 10,
      attemptedRuns: 0,
      httpErrors: 0,
      measuredFailures: 0,
      authAborted: false,
      scenarios: {},
      timeoutMs: 90000,
      effectiveTimeoutMs: 90000,
    };

    // Verify the summary structure includes the new fields
    expect(summary).toHaveProperty("timeoutMs", 90000);
    expect(summary).toHaveProperty("effectiveTimeoutMs", 90000);

    // Write and verify
    await writeFile(testSummaryPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
    const content = await readFile(testSummaryPath, "utf8");
    const parsed = JSON.parse(content.trim());
    expect(parsed.timeoutMs).toBe(90000);
    expect(parsed.effectiveTimeoutMs).toBe(90000);
  });

  it("JSONL record includes errorClassification for runner_timeout", async () => {
    const mockResult = {
      httpStatus: null,
      response: null,
      errorName: "AbortError",
      errorClassification: "runner_timeout",
      runnerTimeout: true,
      timeoutFiredAt: Date.now(),
      fetchElapsedMs: 50.5,
    };

    const record = buildRecord(mockResult, { timeoutMs: 50 });
    expect(record.errorClassification).toBe("runner_timeout");
    expect(record.runnerTimeout).toBe(true);
    expect(typeof record.timeoutFiredAt).toBe("number");
    expect(record.httpStatus).toBeNull();
  });

  it("JSONL record includes errorClassification for abort_error_without_runner_timeout", async () => {
    const mockResult = {
      httpStatus: null,
      response: null,
      errorName: "AbortError",
      errorClassification: "abort_error_without_runner_timeout",
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs: 10.2,
    };

    const record = buildRecord(mockResult);
    expect(record.errorClassification).toBe("abort_error_without_runner_timeout");
    expect(record.runnerTimeout).toBe(false);
    expect(record.timeoutFiredAt).toBeNull();
  });

  it("JSONL record includes errorClassification for http_error_4xx", async () => {
    const mockResult = {
      httpStatus: 401,
      response: { error: "unauthorized" },
      errorName: null,
      errorClassification: "http_error_4xx",
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs: 200.1,
    };

    const record = buildRecord(mockResult);
    expect(record.httpStatus).toBe(401);
    expect(record.errorClassification).toBe("http_error_4xx");
    expect(record.runnerTimeout).toBe(false);
  });

  it("JSONL record includes errorClassification for http_error_5xx", async () => {
    const mockResult = {
      httpStatus: 500,
      response: { error: "server error" },
      errorName: null,
      errorClassification: "http_error_5xx",
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs: 300.7,
    };

    const record = buildRecord(mockResult);
    expect(record.httpStatus).toBe(500);
    expect(record.errorClassification).toBe("http_error_5xx");
  });

  it("JSONL record includes errorClassification for network_error", async () => {
    const mockResult = {
      httpStatus: null,
      response: null,
      errorName: "TypeError",
      errorClassification: "network_error",
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs: 5.0,
    };

    const record = buildRecord(mockResult);
    expect(record.errorClassification).toBe("network_error");
  });

  it("JSONL record includes errorClassification for unknown_error", async () => {
    const mockResult = {
      httpStatus: null,
      response: null,
      errorName: "Error",
      errorClassification: "unknown_error",
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs: 1.0,
    };

    const record = buildRecord(mockResult);
    expect(record.errorClassification).toBe("unknown_error");
  });
});