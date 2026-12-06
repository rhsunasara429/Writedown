import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkRateLimit,
  RateLimitError,
  getGuestRateLimitConfig,
  getRemainingCalls,
  resetRateLimit,
} from "./rate-limit";

describe("rate-limit", () => {
  const config = { requestsPerMinute: 3, windowMs: 60_000 };

  beforeEach(() => {
    vi.useFakeTimers();
    resetRateLimit("test-ip", "chat");
    resetRateLimit("test-ip", "design");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests within the limit", () => {
    for (let i = 0; i < 3; i++) {
      expect(() => checkRateLimit("test-ip", "chat", config)).not.toThrow();
    }
  });

  it("throws RateLimitError when limit exceeded", () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit("test-ip", "chat", config);
    }
    expect(() => checkRateLimit("test-ip", "chat", config)).toThrow(
      RateLimitError
    );
  });

  it("resets after window expires", () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit("test-ip", "chat", config);
    }
    expect(() => checkRateLimit("test-ip", "chat", config)).toThrow(
      RateLimitError
    );

    vi.advanceTimersByTime(60_001);
    expect(() => checkRateLimit("test-ip", "chat", config)).not.toThrow();
  });

  it("tracks limits per identifier and endpoint independently", () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit("ip-1", "chat", config);
    }
    expect(() => checkRateLimit("ip-1", "chat", config)).toThrow(
      RateLimitError
    );
    expect(() => checkRateLimit("ip-2", "chat", config)).not.toThrow();
    expect(() => checkRateLimit("ip-1", "design", config)).not.toThrow();
  });

  it("getRemainingCalls returns correct count", () => {
    expect(getRemainingCalls("test-ip", "chat", config)).toBe(3);
    checkRateLimit("test-ip", "chat", config);
    expect(getRemainingCalls("test-ip", "chat", config)).toBe(2);
  });

  it("reads configurable defaults from the environment", async () => {
    const env = {
      GUEST_CHAT_RATE_LIMIT: "7",
    } as Record<string, string | undefined>;
    const limit = await getGuestRateLimitConfig("chat", env);
    expect(limit.requestsPerMinute).toBe(7);
  });

  it("falls back to shared limit when endpoint-specific is missing", async () => {
    const env = {
      GUEST_AI_RATE_LIMIT: "44",
    } as Record<string, string | undefined>;
    const limit = await getGuestRateLimitConfig("chat", env);
    expect(limit.requestsPerMinute).toBe(44);
  });

  it("fall back to defaults", async () => {
    const env = {} as Record<string, string | undefined>;
    const limit = await getGuestRateLimitConfig("chat", env);
    expect(limit.requestsPerMinute).toBe(30);
  });
});
