import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => {
  class GuestConversionError extends Error {
    code: string;
    status: number;
    constructor(code: string, message: string, status: number) {
      super(message);
      this.name = "GuestConversionError";
      this.code = code;
      this.status = status;
    }
  }

  return {
    GuestConversionError,
    getDb: vi.fn(),
    insertValues: vi.fn(),
    convertGuestToAccount: vi.fn(),
    clearGuestSessionCookie: vi.fn(),
    createSession: vi.fn(),
    hashPassword: vi.fn(),
    setSessionCookie: vi.fn(),
    grantStarterCredits: vi.fn(),
    isServerKeyConfigured: vi.fn(),
    jsonError: (message: string, status = 400) =>
      new Response(JSON.stringify({ error: message }), {
        status,
        headers: { "content-type": "application/json" },
      }),
  };
});

vi.mock("@/db", () => ({
  getDb: mocks.getDb,
}));

vi.mock("@/lib/guest-auth", () => ({
  GUEST_SESSION_COOKIE: "wd_guest",
  GuestConversionError: mocks.GuestConversionError,
  clearGuestSessionCookie: mocks.clearGuestSessionCookie,
  convertGuestToAccount: mocks.convertGuestToAccount,
}));

vi.mock("@/lib/auth", () => ({
  createSession: mocks.createSession,
  hashPassword: mocks.hashPassword,
  setSessionCookie: mocks.setSessionCookie,
  grantStarterCredits: mocks.grantStarterCredits,
  toPublicUser: (row: {
    id: string;
    name: string;
    email: string;
    createdAt: number;
    credits?: number;
  }) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.createdAt,
    credits: row.credits,
    guest: false,
  }),
}));

vi.mock("@/lib/api", () => ({
  isServerKeyConfigured: mocks.isServerKeyConfigured,
  jsonError: mocks.jsonError,
}));

import { POST } from "./route";

const body = {
  name: "Aarav Sharma",
  email: "aarav@college.edu",
  password: "strong-password",
};

function request(withGuestCookie: boolean) {
  return new NextRequest("http://localhost/api/auth/signup", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(withGuestCookie ? { cookie: "wd_guest=guest-session-token" } : {}),
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getDb.mockResolvedValue({
    insert: vi.fn(() => ({ values: mocks.insertValues })),
  });
  mocks.insertValues.mockResolvedValue(undefined);
  mocks.hashPassword.mockResolvedValue("hashed-password");
  mocks.createSession.mockResolvedValue({
    token: "authenticated-token",
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });
  mocks.grantStarterCredits.mockResolvedValue(7_500);
  mocks.isServerKeyConfigured.mockResolvedValue(true);
});

describe("signup route", () => {
  it("supports normal signup without a guest session", async () => {
    const response = await POST(request(false));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.user).toMatchObject({
      email: body.email,
      credits: 7_500,
      guest: false,
    });
    expect(mocks.convertGuestToAccount).not.toHaveBeenCalled();
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        email: body.email,
        lastLoginAt: expect.any(Number),
        loginCount: 1,
      })
    );
    expect(mocks.grantStarterCredits).toHaveBeenCalledTimes(1);
    expect(mocks.setSessionCookie).toHaveBeenCalledTimes(1);
    expect(mocks.clearGuestSessionCookie).not.toHaveBeenCalled();
  });

  it("converts a guest and returns the final registered balance", async () => {
    mocks.convertGuestToAccount.mockResolvedValue({
      user: {
        id: "guest-user",
        name: body.name,
        email: body.email,
        createdAt: Date.now(),
        credits: 7_500,
        guest: false,
      },
      token: "authenticated-token",
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      topUpAmount: 6_500,
    });

    const response = await POST(request(true));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.user).toMatchObject({
      id: "guest-user",
      credits: 7_500,
      guest: false,
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
    expect(mocks.grantStarterCredits).not.toHaveBeenCalled();
    expect(mocks.setSessionCookie).toHaveBeenCalledWith(
      expect.anything(),
      "authenticated-token",
      expect.any(Number)
    );
    expect(mocks.clearGuestSessionCookie).toHaveBeenCalledTimes(1);
  });

  it("reports a duplicate email during guest conversion without touching the guest", async () => {
    mocks.convertGuestToAccount.mockRejectedValue(
      new mocks.GuestConversionError(
        "email_in_use",
        "An account with this email already exists. Try signing in.",
        409
      )
    );

    const response = await POST(request(true));
    const payload = await response.json();

    expect(response.status).toBe(409);
    expect(payload.error).toBe(
      "An account with this email already exists. Try signing in."
    );
    expect(mocks.insertValues).not.toHaveBeenCalled();
    expect(mocks.clearGuestSessionCookie).not.toHaveBeenCalled();
  });

  it("falls back to a normal signup when the guest cookie is stale", async () => {
    mocks.convertGuestToAccount.mockRejectedValue(
      new mocks.GuestConversionError(
        "no_guest_session",
        "No active guest session found.",
        401
      )
    );

    const response = await POST(request(true));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.user.credits).toBe(7_500);
    expect(mocks.insertValues).toHaveBeenCalledTimes(1);
    expect(mocks.clearGuestSessionCookie).toHaveBeenCalledTimes(1);
  });

  it("returns a safe error when conversion fails unexpectedly", async () => {
    mocks.convertGuestToAccount.mockRejectedValue(
      new mocks.GuestConversionError(
        "conversion_failed",
        "Account creation failed. Try again.",
        500
      )
    );

    const response = await POST(request(true));
    const payload = await response.json();

    expect(response.status).toBe(500);
    expect(payload.error).toBe("Account creation failed. Try again.");
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });
});
