import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GeminiRequestError,
  geminiGenerate,
  getGeminiFailureFromError,
  getGeminiUsageFromError,
  withGeminiUsage,
} from "./gemini";

const FIRST_MODEL = "gemini-3.5-flash-lite";
const SECOND_MODEL = "gemini-3.1-flash-lite";
const MODEL_COUNT = 7;

const baseOptions = {
  apiKey: "test-key",
  contents: [{ role: "user" as const, parts: [{ text: "Hello" }] }],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function successResponse(
  text = "Hello",
  usageMetadata?: Record<string, number>
): Response {
  return jsonResponse({
    candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
    ...(usageMetadata ? { usageMetadata } : {}),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("geminiGenerate usage", () => {
  it("returns parts, model and usage for a single call", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      successResponse("Hi there", {
        promptTokenCount: 12,
        candidatesTokenCount: 7,
        totalTokenCount: 19,
        cachedContentTokenCount: 3,
        thoughtsTokenCount: 2,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await geminiGenerate(baseOptions);

    expect(result.parts).toEqual([{ text: "Hi there" }]);
    expect(result.model).toBe(FIRST_MODEL);
    expect(result.usage).toMatchObject({
      model: FIRST_MODEL,
      promptTokens: 12,
      candidatesTokens: 7,
      totalTokens: 19,
      cachedTokens: 3,
      thoughtsTokens: 2,
      usageAvailable: true,
      cachedTokensAvailable: true,
      finishReason: "STOP",
      callType: "chat",
      callIndex: 0,
      attempts: [],
      outputValid: null,
    });
    expect(result.usage.responseChars).toBe(8);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends the API key in the x-goog-api-key header, not the URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(successResponse("Hello"));
    vi.stubGlobal("fetch", fetchMock);

    await geminiGenerate(baseOptions);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain("key=");
    expect(url).not.toContain("test-key");
    expect(init.headers).toMatchObject({
      "x-goog-api-key": "test-key",
      "content-type": "application/json",
    });
  });

  it("falls back to the next model and records the failed attempt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(
        successResponse("Recovered", {
          promptTokenCount: 5,
          candidatesTokenCount: 2,
          totalTokenCount: 7,
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await geminiGenerate(baseOptions);

    expect(result.model).toBe(SECOND_MODEL);
    expect(result.usage.model).toBe(SECOND_MODEL);
    expect(result.usage.fallbackAttempts).toEqual([`${FIRST_MODEL}: 503`]);
    expect(result.usage.totalTokens).toBe(7);
    expect(result.usage.attempts).toHaveLength(1);
    expect(result.usage.attempts?.[0]).toMatchObject({
      model: FIRST_MODEL,
      errorCategory: "unavailable",
      httpStatus: 503,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("marks usage unavailable when metadata is missing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(successResponse("No usage")));

    const result = await geminiGenerate(baseOptions);

    expect(result.usage).toMatchObject({
      promptTokens: null,
      candidatesTokens: null,
      totalTokens: null,
      cachedTokens: null,
      thoughtsTokens: null,
      cachedTokensAvailable: false,
      usageAvailable: false,
    });
  });

  it("marks empty usage metadata as unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(successResponse("Empty metadata", {}))
    );

    const result = await geminiGenerate(baseOptions);

    expect(result.usage.usageAvailable).toBe(false);
    expect(result.usage.promptTokens).toBeNull();
    expect(result.usage.candidatesTokens).toBeNull();
    expect(result.usage.totalTokens).toBeNull();
  });

  it("keeps reported zero counts as available", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        successResponse("Zero", {
          promptTokenCount: 0,
          candidatesTokenCount: 0,
          totalTokenCount: 0,
          cachedContentTokenCount: 0,
          thoughtsTokenCount: 0,
        })
      )
    );

    const result = await geminiGenerate(baseOptions);

    expect(result.usage).toMatchObject({
      promptTokens: 0,
      candidatesTokens: 0,
      totalTokens: 0,
      cachedTokens: 0,
      thoughtsTokens: 0,
      usageAvailable: true,
      cachedTokensAvailable: true,
    });
  });

  it("keeps partial counts and marks the rest unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        successResponse("Partial", {
          promptTokenCount: 9,
        })
      )
    );

    const result = await geminiGenerate(baseOptions);

    expect(result.usage).toMatchObject({
      promptTokens: 9,
      candidatesTokens: null,
      totalTokens: null,
      cachedTokens: null,
      usageAvailable: true,
    });
  });

  it("preserves usage metadata from empty responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () =>
        jsonResponse({
          candidates: [],
          usageMetadata: {
            promptTokenCount: 11,
            candidatesTokenCount: 0,
            totalTokenCount: 11,
          },
        })
      )
    );

    const error = await geminiGenerate(baseOptions).catch(
      (cause: unknown) => cause
    );

    expect(error).toBeInstanceOf(GeminiRequestError);
    const failure = getGeminiFailureFromError(error);
    expect(failure).toMatchObject({
      errorCategory: "empty_response",
      httpStatus: 200,
    });
    expect(failure?.usage).toMatchObject({
      promptTokens: 11,
      candidatesTokens: 0,
      totalTokens: 11,
      usageAvailable: true,
    });
    expect(failure?.attempts).toHaveLength(MODEL_COUNT);
    expect(failure?.attempts[0].usage).toMatchObject({
      promptTokens: 11,
      totalTokens: 11,
    });
  });

  it("throws a friendly error with attempts when every model fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const error = await geminiGenerate(baseOptions).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(GeminiRequestError);
    expect(error).toMatchObject({
      name: "GeminiRequestError",
      message: "Writedown AI is busy right now. Please try again in a minute.",
      errorCategory: "unavailable",
      httpStatus: 503,
    });
    expect((error as GeminiRequestError).attempts).toHaveLength(MODEL_COUNT);
    expect((error as GeminiRequestError).attempts[0]).toEqual({
      model: FIRST_MODEL,
      error: `${FIRST_MODEL}: 503`,
    });
    expect((error as GeminiRequestError).attemptDetails[0]).toMatchObject({
      model: FIRST_MODEL,
      errorCategory: "unavailable",
      httpStatus: 503,
    });
    expect(fetchMock).toHaveBeenCalledTimes(MODEL_COUNT);
  });

  it("stops retrying after an auth failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("nope", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    const error = await geminiGenerate(baseOptions).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(GeminiRequestError);
    expect((error as GeminiRequestError).message).toBe(
      "Writedown AI is temporarily unavailable. Please try again in a moment."
    );
    expect((error as GeminiRequestError).attempts).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not include the API key in recorded attempt errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(
        new TypeError(
          "request failed for https://generativelanguage.googleapis.com/v1beta/models/x:generateContent?key=super-secret-key"
        )
      )
    );

    const error = await geminiGenerate({
      ...baseOptions,
      apiKey: "super-secret-key",
    }).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(GeminiRequestError);
    expect(JSON.stringify((error as GeminiRequestError).attemptDetails)).not.toContain(
      "super-secret-key"
    );
    expect((error as GeminiRequestError).attemptDetails[0].error).toBe(
      `${FIRST_MODEL}: network error`
    );
  });

  it("attaches usage to errors raised after a successful call", () => {
    const usage = {
      model: FIRST_MODEL,
      promptTokens: 1,
      candidatesTokens: 2,
      totalTokens: 3,
      cachedTokens: null,
      usageAvailable: true,
      fallbackAttempts: [],
    };
    const error = withGeminiUsage(new Error("bad output"), usage);

    expect(getGeminiUsageFromError(error)).toBe(usage);
    expect(getGeminiUsageFromError(new Error("unrelated"))).toBeUndefined();
    expect(getGeminiUsageFromError(null)).toBeUndefined();
  });
});
