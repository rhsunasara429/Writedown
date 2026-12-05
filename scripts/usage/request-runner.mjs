/**
 * Request runner for WriteDown usage measurement.
 * Exported for testing without invoking the CLI harness.
 */
export const ENDPOINT = "/api/internal/usage-test";

export const ALLOWED_RESPONSE_KEYS = [
  "executionId",
  "ok",
  "taskSuccess",
  "scopeSuccess",
  "shape",
];

export function sanitizeResponse(value) {
  if (!value || typeof value !== "object") return null;
  const result = {};
  for (const key of ALLOWED_RESPONSE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      result[key] = value[key];
    }
  }
  return result;
}

export function isNetworkError(error) {
  if (!(error instanceof Error)) return false;
  return (
    error instanceof TypeError &&
    (error.cause?.code === "ENOTFOUND" ||
     error.cause?.code === "ECONNREFUSED" ||
     error.cause?.code === "ETIMEDOUT" ||
     error.cause?.code === "ENETUNREACH" ||
     error.cause?.code === "EAI_AGAIN")
  );
}

/**
 * Execute a single test request with timeout diagnostics.
 *
 * @param {string} baseUrl - Base URL of the API (e.g., "http://localhost:3000")
 * @param {string} token - Bearer token for authorization
 * @param {object} request - Request payload
 * @param {number} timeoutMs - Per-request timeout in milliseconds
 * @param {Function} [fetchImpl=globalThis.fetch] - Fetch implementation (for testing)
 * @returns {Promise<object>} Result with status, response, error info, and timing
 */
export async function runOne(baseUrl, token, request, timeoutMs, fetchImpl = globalThis.fetch) {
  const controller = new AbortController();
  let runnerTimeoutFired = false;
  let timeoutFiredAt = null;
  const fetchStart = performance.now();

  const timer = setTimeout(() => {
    runnerTimeoutFired = true;
    timeoutFiredAt = Date.now();
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(`${baseUrl}${ENDPOINT}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    const fetchElapsedMs = performance.now() - fetchStart;

    let errorClassification = null;
    if (response.status >= 200 && response.status < 300) {
      errorClassification = null;
    } else if (response.status >= 400 && response.status < 500) {
      errorClassification = "http_error_4xx";
    } else if (response.status >= 500 && response.status < 600) {
      errorClassification = "http_error_5xx";
    }

    return {
      httpStatus: response.status,
      response: sanitizeResponse(parsed),
      errorName: null,
      errorClassification,
      runnerTimeout: false,
      timeoutFiredAt: null,
      fetchElapsedMs,
    };
  } catch (error) {
    const fetchElapsedMs = performance.now() - fetchStart;
    const errorName = error instanceof Error ? error.name : "UnknownError";

    let errorClassification = "unknown_error";
    if (errorName === "AbortError") {
      errorClassification = runnerTimeoutFired
        ? "runner_timeout"
        : "abort_error_without_runner_timeout";
    } else if (isNetworkError(error)) {
      errorClassification = "network_error";
    }

    return {
      httpStatus: null,
      response: null,
      errorName,
      errorClassification,
      runnerTimeout: runnerTimeoutFired,
      timeoutFiredAt,
      fetchElapsedMs,
    };
  } finally {
    clearTimeout(timer);
  }
}