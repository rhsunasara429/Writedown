import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCloudflareContext: vi.fn(),
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: mocks.getCloudflareContext,
}));

import { getAdminEmail, isAdminEmail } from "./admin";

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.ADMIN_EMAIL;
});

afterEach(() => {
  delete process.env.ADMIN_EMAIL;
});

describe("getAdminEmail", () => {
  it("reads and normalizes ADMIN_EMAIL from the Cloudflare env", async () => {
    mocks.getCloudflareContext.mockResolvedValue({
      env: { ADMIN_EMAIL: "  Owner@Example.com " },
    } as never);

    await expect(getAdminEmail()).resolves.toBe("owner@example.com");
  });

  it("falls back to process.env when Cloudflare context is unavailable", async () => {
    mocks.getCloudflareContext.mockRejectedValue(new Error("no context"));
    process.env.ADMIN_EMAIL = "Owner@Example.com";

    await expect(getAdminEmail()).resolves.toBe("owner@example.com");
  });

  it("returns empty when ADMIN_EMAIL is not configured", async () => {
    mocks.getCloudflareContext.mockResolvedValue({ env: {} } as never);

    await expect(getAdminEmail()).resolves.toBe("");
  });
});

describe("isAdminEmail", () => {
  it("matches case-insensitively", () => {
    expect(isAdminEmail("Owner@Example.com", "owner@example.com")).toBe(true);
  });

  it("rejects other accounts and an unset admin email", () => {
    expect(isAdminEmail("student@college.edu", "owner@example.com")).toBe(false);
    expect(isAdminEmail("owner@example.com", "")).toBe(false);
  });
});
