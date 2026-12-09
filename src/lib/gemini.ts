import type {
  GeminiAttemptDetail,
  GeminiAttemptUsage,
  GeminiCallType,
  GeminiErrorCategory,
  GeminiFailedCall,
  GeminiUsage,
} from "./types";

export interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
  thought?: boolean;
}

export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

export interface GeminiFunctionDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface GeminiTool {
  functionDeclarations?: GeminiFunctionDeclaration[];
  /** Built-in Google Search grounding. Never combine with function calls in one request. */
  googleSearch?: Record<string, never>;
}

export interface GeminiGroundingChunk {
  uri: string;
  title: string;
}

export interface GeminiGroundingMetadata {
  webSearchQueries: string[];
  chunks: GeminiGroundingChunk[];
}

export interface GeminiCallContext {
  executionId?: string;
  callType?: GeminiCallType;
  callIndex?: number;
}

interface GenerateOptions extends GeminiCallContext {
  apiKey: string;
  contents: GeminiContent[];
  system?: string;
  tools?: GeminiTool[];
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface GeminiGenerateResult {
  parts: GeminiPart[];
  usage: GeminiUsage;
  model: string;
  grounding: GeminiGroundingMetadata | null;
}

export interface GeminiAttempt {
  model: string;
  error: string;
}

export class GeminiRequestError extends Error {
  readonly attempts: GeminiAttempt[];
  readonly attemptDetails: GeminiAttemptDetail[];
  readonly errorCategory: GeminiErrorCategory;
  readonly httpStatus: number | null;
  readonly durationMs: number;
  readonly callType: GeminiCallType;
  readonly callIndex: number;
  readonly executionId?: string;
  readonly usage?: GeminiUsage;

  constructor(
    message: string,
    details: GeminiAttemptDetail[],
    options: {
      errorCategory: GeminiErrorCategory;
      durationMs: number;
      callType: GeminiCallType;
      callIndex: number;
      executionId?: string;
      usage?: GeminiUsage;
    }
  ) {
    super(message);
    this.name = "GeminiRequestError";
    this.attemptDetails = details;
    this.attempts = details.map((detail) => ({
      model: detail.model,
      error: detail.error,
    }));
    this.errorCategory = options.errorCategory;
    this.httpStatus =
      [...details].reverse().find((detail) => detail.httpStatus !== null)
        ?.httpStatus ?? null;
    this.durationMs = options.durationMs;
    this.callType = options.callType;
    this.callIndex = options.callIndex;
    this.executionId = options.executionId;
    this.usage = options.usage;
  }
}

/** A 200 response that contained no usable parts but may contain usage. */
export class GeminiEmptyResponseError extends Error {
  readonly usage: GeminiUsage;

  constructor(usage: GeminiUsage) {
    super("The AI returned an empty response.");
    this.name = "GeminiEmptyResponseError";
    this.usage = usage;
  }
}

const USAGE_KEY: unique symbol = Symbol("geminiUsage");
type ErrorWithUsage = Error & { [USAGE_KEY]?: GeminiUsage };

// Design helpers parse model output after a successful call. Attaching usage to
// the error lets the runtime count tokens even when the output is unusable.
export function withGeminiUsage<T extends Error>(error: T, usage: GeminiUsage): T {
  Object.defineProperty(error, USAGE_KEY, {
    value: usage,
    enumerable: false,
    configurable: true,
  });
  return error;
}

export function getGeminiUsageFromError(error: unknown): GeminiUsage | undefined {
  if (error && typeof error === "object" && USAGE_KEY in error) {
    return (error as ErrorWithUsage)[USAGE_KEY];
  }
  return undefined;
}

/**
 * Converts a Gemini failure into a recordable failed call. Returns null for
 * post-processing errors (invalid JSON/schema), which are successful calls with
 * unusable output rather than failed Gemini requests.
 */
export function getGeminiFailureFromError(
  error: unknown
): GeminiFailedCall | null {
  if (error instanceof GeminiRequestError) {
    return {
      callIndex: error.callIndex,
      callType: error.callType,
      attempts: error.attemptDetails,
      durationMs: error.durationMs,
      errorCategory: error.errorCategory,
      httpStatus: error.httpStatus,
      usage: error.usage,
    };
  }
  if (error instanceof GeminiEmptyResponseError) {
    const usage = error.usage;
    return {
      callIndex: usage.callIndex ?? 0,
      callType: usage.callType ?? "chat",
      attempts: usage.attempts ?? [],
      durationMs: usage.durationMs ?? 0,
      errorCategory: "empty_response",
      httpStatus: 200,
      usage,
    };
  }
  return null;
}

// Ordered by availability: the first three respond consistently today, while
// the newer flash models are kept as fallbacks for when they roll out.
const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
];

interface UsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
  cachedContentTokenCount?: number;
  thoughtsTokenCount?: number;
}

interface ModelCallResult {
  parts: GeminiPart[];
  promptTokens: number | null;
  candidatesTokens: number | null;
  totalTokens: number | null;
  cachedTokens: number | null;
  thoughtsTokens: number | null;
  usageAvailable: boolean;
  finishReason: string | null;
  blockReason: string | null;
  modelVersion: string | null;
  grounding: GeminiGroundingMetadata | null;
}

class ModelHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = "ModelHttpError";
    this.status = status;
  }
}

// Returns null when Gemini did not report a usable count. A reported zero is a
// valid measurement and stays zero.
function toTokenCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

function classifyStatus(status: number): GeminiErrorCategory {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return "unavailable";
  }
  if (status === 400 || status === 404 || status === 422) return "bad_request";
  return "unknown";
}

function isTimeout(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || /timed?\s*out/i.test(error.message))
  );
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function attemptUsageFromUsage(usage: GeminiUsage): GeminiAttemptUsage {
  return {
    promptTokens: usage.promptTokens,
    candidatesTokens: usage.candidatesTokens,
    totalTokens: usage.totalTokens,
    cachedTokens: usage.cachedTokens,
    thoughtsTokens: usage.thoughtsTokens ?? null,
    usageAvailable: usage.usageAvailable,
  };
}

function toAttemptDetail(
  model: string,
  error: unknown,
  durationMs: number
): GeminiAttemptDetail {
  if (error instanceof GeminiEmptyResponseError) {
    return {
      model,
      error: `${model}: empty response`,
      errorCategory: "empty_response",
      httpStatus: 200,
      durationMs,
      usage: attemptUsageFromUsage(error.usage),
    };
  }
  if (error instanceof ModelHttpError) {
    return {
      model,
      error: `${model}: ${error.status}`,
      errorCategory: classifyStatus(error.status),
      httpStatus: error.status,
      durationMs,
    };
  }
  if (isTimeout(error)) {
    return {
      model,
      error: `${model}: timeout`,
      errorCategory: "timeout",
      httpStatus: null,
      durationMs,
    };
  }
  if (isAbort(error)) {
    return {
      model,
      error: `${model}: aborted`,
      errorCategory: "aborted",
      httpStatus: null,
      durationMs,
    };
  }
  if (error instanceof TypeError) {
    return {
      model,
      error: `${model}: network error`,
      errorCategory: "network",
      httpStatus: null,
      durationMs,
    };
  }
  return {
    model,
    error: `${model}: request failed`,
    errorCategory: "unknown",
    httpStatus: null,
    durationMs,
  };
}

function pickErrorCategory(
  attempts: GeminiAttemptDetail[]
): GeminiErrorCategory {
  if (attempts.some((attempt) => attempt.errorCategory === "auth")) {
    return "auth";
  }
  if (attempts.some((attempt) => attempt.errorCategory === "rate_limit")) {
    return "rate_limit";
  }
  if (attempts.some((attempt) => attempt.errorCategory === "unavailable")) {
    return "unavailable";
  }
  if (attempts.some((attempt) => attempt.errorCategory === "bad_request")) {
    return "bad_request";
  }
  if (attempts.length && attempts.every((attempt) => attempt.errorCategory === "timeout")) {
    return "timeout";
  }
  if (attempts.length && attempts.every((attempt) => attempt.errorCategory === "network")) {
    return "network";
  }
  if (attempts.length && attempts.every((attempt) => attempt.errorCategory === "aborted")) {
    return "aborted";
  }
  if (
    attempts.length &&
    attempts.every((attempt) => attempt.errorCategory === "empty_response")
  ) {
    return "empty_response";
  }
  return "unknown";
}

function friendlyMessage(category: GeminiErrorCategory): string {
  if (category === "auth") {
    return "Writedown AI is temporarily unavailable. Please try again in a moment.";
  }
  if (category === "rate_limit" || category === "unavailable") {
    return "Writedown AI is busy right now. Please try again in a minute.";
  }
  if (category === "bad_request") {
    return "The AI could not process that request. Try rephrasing it.";
  }
  return "Writedown AI is unavailable right now. Please try again.";
}

function buildUsage(
  model: string,
  result: ModelCallResult,
  options: GenerateOptions,
  durationMs: number,
  attempts: GeminiAttemptDetail[]
): GeminiUsage {
  return {
    model,
    promptTokens: result.promptTokens,
    candidatesTokens: result.candidatesTokens,
    totalTokens: result.totalTokens,
    cachedTokens: result.cachedTokens,
    usageAvailable: result.usageAvailable,
    fallbackAttempts: attempts.map((attempt) => attempt.error),
    executionId: options.executionId,
    callType: options.callType ?? "chat",
    callIndex: options.callIndex ?? 0,
    durationMs,
    attempts: [...attempts],
    thoughtsTokens: result.thoughtsTokens,
    cachedTokensAvailable: result.cachedTokens !== null,
    finishReason: result.finishReason,
    blockReason: result.blockReason,
    modelVersion: result.modelVersion,
    outputValid: null,
    responseChars: result.parts
      .map((part) => part.text ?? "")
      .join("").length,
  };
}

async function callModel(
  model: string,
  body: Record<string, unknown>,
  apiKey: string
): Promise<ModelCallResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    throw new ModelHttpError(res.status);
  }
  const data = (await res.json()) as {
    candidates?: {
      content?: { parts?: GeminiPart[] };
      finishReason?: string;
      groundingMetadata?: {
        webSearchQueries?: unknown;
        groundingChunks?: { web?: { uri?: unknown; title?: unknown } }[];
      };
    }[];
    promptFeedback?: { blockReason?: string };
    usageMetadata?: UsageMetadata;
    modelVersion?: string;
  };
  const rawParts = data.candidates?.[0]?.content?.parts;
  const parts = Array.isArray(rawParts)
    ? rawParts.filter((part) => !part.thought)
    : [];

  const metadata = data.usageMetadata;
  const promptTokens = toTokenCount(metadata?.promptTokenCount);
  const candidatesTokens = toTokenCount(metadata?.candidatesTokenCount);
  const totalTokens = toTokenCount(metadata?.totalTokenCount);
  const cachedTokens = toTokenCount(metadata?.cachedContentTokenCount);
  const thoughtsTokens = toTokenCount(metadata?.thoughtsTokenCount);
  const usageAvailable =
    promptTokens !== null || candidatesTokens !== null || totalTokens !== null;

  const rawGrounding = data.candidates?.[0]?.groundingMetadata;
  const grounding: GeminiGroundingMetadata | null = rawGrounding
    ? {
        webSearchQueries: Array.isArray(rawGrounding.webSearchQueries)
          ? rawGrounding.webSearchQueries.filter(
              (query): query is string => typeof query === "string"
            )
          : [],
        chunks: Array.isArray(rawGrounding.groundingChunks)
          ? rawGrounding.groundingChunks
              .map((chunk) => ({
                uri:
                  typeof chunk.web?.uri === "string" ? chunk.web.uri.trim() : "",
                title:
                  typeof chunk.web?.title === "string"
                    ? chunk.web.title.trim()
                    : "",
              }))
              .filter((chunk) => chunk.uri.length > 0)
          : [],
      }
    : null;

  return {
    parts,
    promptTokens,
    candidatesTokens,
    totalTokens,
    cachedTokens,
    thoughtsTokens,
    usageAvailable,
    finishReason:
      typeof data.candidates?.[0]?.finishReason === "string"
        ? data.candidates[0].finishReason
        : null,
    blockReason:
      typeof data.promptFeedback?.blockReason === "string"
        ? data.promptFeedback.blockReason
        : null,
    modelVersion:
      typeof data.modelVersion === "string" ? data.modelVersion : null,
    grounding,
  };
}

export async function geminiGenerate(
  options: GenerateOptions
): Promise<GeminiGenerateResult> {
  const body: Record<string, unknown> = { contents: options.contents };
  if (options.system) {
    body.systemInstruction = { parts: [{ text: options.system }] };
  }
  if (options.tools?.length) {
    body.tools = options.tools;
  }
  const generationConfig: Record<string, unknown> = {};
  if (options.json) generationConfig.responseMimeType = "application/json";
  if (options.temperature !== undefined) generationConfig.temperature = options.temperature;
  if (options.maxOutputTokens !== undefined) {
    generationConfig.maxOutputTokens = options.maxOutputTokens;
  }
  if (Object.keys(generationConfig).length) {
    body.generationConfig = generationConfig;
  }

  const callStartedAt = Date.now();
  const attempts: GeminiAttemptDetail[] = [];
  let lastUsageWithTokens: GeminiUsage | undefined;

  for (const model of MODELS) {
    const attemptStartedAt = Date.now();
    try {
      const result = await callModel(model, body, options.apiKey);
      const usage = buildUsage(
        model,
        result,
        options,
        Date.now() - callStartedAt,
        attempts
      );
      if (!result.parts.length) {
        throw new GeminiEmptyResponseError(usage);
      }
      return { parts: result.parts, model, usage, grounding: result.grounding };
    } catch (error) {
      const detail = toAttemptDetail(
        model,
        error,
        Date.now() - attemptStartedAt
      );
      attempts.push(detail);
      if (error instanceof GeminiEmptyResponseError) {
        lastUsageWithTokens = error.usage;
      }
      if (detail.errorCategory === "auth") break;
    }
  }

  const category = pickErrorCategory(attempts);
  throw new GeminiRequestError(
    friendlyMessage(category),
    attempts,
    {
      errorCategory: category,
      durationMs: Date.now() - callStartedAt,
      callType: options.callType ?? "chat",
      callIndex: options.callIndex ?? 0,
      executionId: options.executionId,
      usage: lastUsageWithTokens,
    }
  );
}

export function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}
