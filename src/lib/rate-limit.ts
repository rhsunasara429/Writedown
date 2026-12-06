import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Lightweight in-memory fixed-window rate limiter for guest AI endpoints.
 *
 * The limiter is intentionally dependency-free and per-isolate. It provides a
 * first line of abuse protection for expensive guest AI calls; platform-level
 * limits remain the authoritative control in production. Limits are read from
 * the environment so they can be tuned without a code change.
 */

export type GuestRateLimitEndpoint = "chat" | "design";

export const DEFAULT_GUEST_RATE_LIMIT: Record<GuestRateLimitEndpoint, number> = {
  chat: 30,
  design: 10,
};

export const DEFAULT_GUEST_RATE_LIMIT_WINDOW_SECONDS = 60;

interface WindowState {
  count: number;
  resetAt: number;
}

const windows = new Map<string, WindowState>();

export class RateLimitError extends Error {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("Too many requests. Please wait a moment and try again.");
    this.name = "RateLimitError";
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}

export interface RateLimitConfig {
  requestsPerMinute: number;
  windowMs: number;
}

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

type Environment = Record<string, string | undefined>;

async function resolveEnvironment(): Promise<Environment> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return { ...process.env, ...(env as unknown as Environment) };
  } catch {
    return process.env as Environment;
  }
}

/** Reads a configurable rate limit for a guest AI endpoint from the environment. */
export async function getGuestRateLimitConfig(
  endpoint: GuestRateLimitEndpoint,
  env?: Environment
): Promise<RateLimitConfig> {
  const resolved = env ?? (await resolveEnvironment());
  const windowSeconds = positiveInteger(
    resolved.GUEST_AI_RATE_WINDOW_SECONDS,
    DEFAULT_GUEST_RATE_LIMIT_WINDOW_SECONDS
  );
  const shared = positiveInteger(resolved.GUEST_AI_RATE_LIMIT, 0);
  const endpointSpecific = positiveInteger(
    endpoint === "chat"
      ? resolved.GUEST_CHAT_RATE_LIMIT
      : resolved.GUEST_DESIGN_RATE_LIMIT,
    0
  );
  const defaultLimit = DEFAULT_GUEST_RATE_LIMIT[endpoint];
  const limit = endpointSpecific || shared || defaultLimit;
  return { requestsPerMinute: limit, windowMs: windowSeconds * 1000 };
}

function keyFor(identifier: string, endpoint: GuestRateLimitEndpoint): string {
  return `${endpoint}:${identifier}`;
}

/**
 * Records a hit for the identifier and throws when the limit is exceeded.
 * `identifier` should be a stable, privacy-preserving value (for example the
 * guest IP hash), never raw content.
 */
export function checkRateLimit(
  identifier: string,
  endpoint: GuestRateLimitEndpoint,
  config: RateLimitConfig
): void {
  const now = Date.now();
  const key = keyFor(identifier, endpoint);
  const existing = windows.get(key);

  if (existing && now < existing.resetAt) {
    if (existing.count >= config.requestsPerMinute) {
      throw new RateLimitError((existing.resetAt - now) / 1000);
    }
    existing.count += 1;
    return;
  }

  windows.set(key, { count: 1, resetAt: now + config.windowMs });
}

/** Remaining allowed calls in the current window, for observability/tests. */
export function getRemainingCalls(
  identifier: string,
  endpoint: GuestRateLimitEndpoint,
  config: RateLimitConfig
): number {
  const now = Date.now();
  const existing = windows.get(keyFor(identifier, endpoint));
  if (!existing || now >= existing.resetAt) return config.requestsPerMinute;
  return Math.max(0, config.requestsPerMinute - existing.count);
}

/** Clears limiter state. Used by tests to keep cases isolated. */
export function resetRateLimit(
  identifier: string,
  endpoint?: GuestRateLimitEndpoint
): void {
  if (endpoint) {
    windows.delete(keyFor(identifier, endpoint));
    return;
  }
  for (const key of windows.keys()) {
    if (key.endsWith(`:${identifier}`)) windows.delete(key);
  }
}
