import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { runOne, isNetworkError, sanitizeResponse } from "./request-runner.mjs";

describe("request-runner", () => {
  describe("sanitizeResponse", () => {
    it("returns null for null/undefined", () => {
      expect(sanitizeResponse(null)).toBeNull();
      expect(sanitizeResponse(undefined)).toBeNull();
    });

    it("returns null for non-object", () => {
      expect(sanitizeResponse("string")).toBeNull();
      expect(sanitizeResponse(123)).toBeNull();
    });

    it("extracts only allowed keys", () => {
      const input = {
        executionId: "test-id",
        ok: true,
        taskSuccess: false,
        scopeSuccess: true,
        shape: { words: 100 },
        extraField: "should be removed",
      };
      const result = sanitizeResponse(input);
      expect(result).toEqual({
        executionId: "test-id",
        ok: true,
        taskSuccess: false,
        scopeSuccess: true,
        shape: { words: 100 },
      });
      expect(result.extraField).toBeUndefined();
    });

    it("handles missing allowed keys gracefully", () => {
      const input = { executionId: "test-id" };
      const result = sanitizeResponse(input);
      expect(result).toEqual({ executionId: "test-id" });
    });
  });

  describe("isNetworkError", () => {
    it("returns false for null/undefined", () => {
      expect(isNetworkError(null)).toBe(false);
      expect(isNetworkError(undefined)).toBe(false);
    });

    it("returns false for non-Error", () => {
      expect(isNetworkError("string")).toBe(false);
      expect(isNetworkError(123)).toBe(false);
      expect(isNetworkError({})).toBe(false);
    });

    it("returns false for Error without cause.code", () => {
      expect(isNetworkError(new Error("generic"))).toBe(false);
    });

    it("returns false for TypeError without known code", () => {
      expect(isNetworkError(new TypeError("random"))).toBe(false);
    });

    it("returns true for ENOTFOUND", () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "ENOTFOUND" };
      expect(isNetworkError(err)).toBe(true);
    });

    it("returns true for ECONNREFUSED", () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "ECONNREFUSED" };
      expect(isNetworkError(err)).toBe(true);
    });

    it("returns true for ETIMEDOUT", () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "ETIMEDOUT" };
      expect(isNetworkError(err)).toBe(true);
    });

    it("returns true for ENETUNREACH", () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "ENETUNREACH" };
      expect(isNetworkError(err)).toBe(true);
    });

    it("returns true for EAI_AGAIN", () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "EAI_AGAIN" };
      expect(isNetworkError(err)).toBe(true);
    });

    it("returns false for unknown error code", () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "UNKNOWN_CODE" };
      expect(isNetworkError(err)).toBe(false);
    });
  });

  describe("runOne", () => {
    let fetchMock;

    beforeEach(() => {
      fetchMock = vi.fn();
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("1. Success before timeout", async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(JSON.stringify({ executionId: "test", ok: true })),
      };
      fetchMock.mockResolvedValue(mockResponse);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.httpStatus).toBe(200);
      expect(result.errorClassification).toBeNull();
      expect(result.runnerTimeout).toBe(false);
      expect(result.timeoutFiredAt).toBeNull();
      expect(result.fetchElapsedMs).toBeGreaterThanOrEqual(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("2. Runner timeout causes abort", async () => {
      // Mock fetch to return a promise that rejects when the passed signal aborts
      fetchMock.mockImplementation((_url, options) => {
        const signal = options?.signal;
        return new Promise((_, reject) => {
          if (signal?.aborted) {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
            return;
          }
          signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      });

      const runPromise = runOne("http://localhost:3000", "token", { kind: "test" }, 50, fetchMock);

      // Advance timers to trigger timeout
      await vi.advanceTimersByTimeAsync(50);

      const result = await runPromise;

      expect(result.errorName).toBe("AbortError");
      expect(result.errorClassification).toBe("runner_timeout");
      expect(result.runnerTimeout).toBe(true);
      expect(result.timeoutFiredAt).not.toBeNull();
      expect(typeof result.timeoutFiredAt).toBe("number");
      expect(result.fetchElapsedMs).toBeGreaterThanOrEqual(0);
    });

    it("3. AbortError without runner timeout", async () => {
      const abortError = new Error("Aborted");
      abortError.name = "AbortError";
      fetchMock.mockRejectedValue(abortError);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.errorName).toBe("AbortError");
      expect(result.errorClassification).toBe("abort_error_without_runner_timeout");
      expect(result.runnerTimeout).toBe(false);
      expect(result.timeoutFiredAt).toBeNull();
    });

    it("4. Network failure (ENOTFOUND)", async () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "ENOTFOUND" };
      fetchMock.mockRejectedValue(err);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.errorClassification).toBe("network_error");
      expect(result.runnerTimeout).toBe(false);
      expect(result.httpStatus).toBeNull();
    });

    it("5. Network failure (ECONNREFUSED)", async () => {
      const err = new TypeError("fetch failed");
      err.cause = { code: "ECONNREFUSED" };
      fetchMock.mockRejectedValue(err);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.errorClassification).toBe("network_error");
      expect(result.runnerTimeout).toBe(false);
    });

    it("6. HTTP 401 response", async () => {
      const mockResponse = {
        ok: false,
        status: 401,
        text: vi.fn().mockResolvedValue(JSON.stringify({ error: "unauthorized" })),
      };
      fetchMock.mockResolvedValue(mockResponse);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.httpStatus).toBe(401);
      expect(result.errorClassification).toBe("http_error_4xx");
      expect(result.runnerTimeout).toBe(false);
    });

    it("7. HTTP 404 response", async () => {
      const mockResponse = {
        ok: false,
        status: 404,
        text: vi.fn().mockResolvedValue(JSON.stringify({ error: "not found" })),
      };
      fetchMock.mockResolvedValue(mockResponse);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.httpStatus).toBe(404);
      expect(result.errorClassification).toBe("http_error_4xx");
      expect(result.runnerTimeout).toBe(false);
    });

    it("8. HTTP 500 response", async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue(JSON.stringify({ error: "server error" })),
      };
      fetchMock.mockResolvedValue(mockResponse);

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.httpStatus).toBe(500);
      expect(result.errorClassification).toBe("http_error_5xx");
      expect(result.runnerTimeout).toBe(false);
    });

    it("9. Unknown error", async () => {
      fetchMock.mockRejectedValue(new Error("boom"));

      const result = await runOne("http://localhost:3000", "token", { kind: "test" }, 1000, fetchMock);

      expect(result.errorClassification).toBe("unknown_error");
      expect(result.runnerTimeout).toBe(false);
      expect(result.errorName).toBe("Error");
    });
  });
});