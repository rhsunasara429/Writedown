import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  limit: vi.fn(),
  updateSet: vi.fn(),
  updateWhere: vi.fn(),
  createSession: vi.fn(),
  setSessionCookie: vi.fn(),
  verifyPassword: vi.fn(),
  isServerKeyConfigured: vi.fn(),
  jsonError: (message: string, status = 400) =>
    new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "content-type": "application/json" },
    }),
}));

vi.mock("@/db", () => ({
  getDb: mocks.getDb,
}));

vi.mock("@/lib/auth", () => ({
  createSession: mocks.createSession,
  setSessionCookie: mocks.setSessionCookie,
  verifyPassword: mocks.verifyPassword,
  toPublicUser: (row: {
    id: string;
    name: string;
    email: string;
    createdAt: number;
    credits?: number;
    isGuest?: number;
  }) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.createdAt,
    credits: row.credits ?? 0,
    guest: row.isGuest === 1,
  }),
}));

vi.mock("@/lib/api", () => ({
  isServerKeyConfigured: mocks.isServerKeyConfigured,
  jsonError: mocks.jsonError,
}));

import { POST } from "./route";

const body = { email: "aarav@college.edu", password: "strong-password" };

function request() {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function registeredUser() {
  return {
    id: "student-1",
    name: "Aarav Sharma",
    email: body.email,
    passwordHash: "registered-hash",
    createdAt: Date.now(),
    lastLoginAt: null,
    loginCount: 3,
    credits: 5_000,
    creditsStarterGranted: 1,
    isGuest: 0,
    guestIpHash: null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateWhere.mockResolvedValue(undefined);
  mocks.getDb.mockResolvedValue({
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({ limit: mocks.limit })),
      })),
    })),
    update: vi.fn(() => ({
      set: vi.fn((values: unknown) => {
        mocks.updateSet(values);
        return { where: mocks.updateWhere };
      }),
    })),
  });
  mocks.createSession.mockResolvedValue({
    token: "authenticated-token",
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });
  mocks.verifyPassword.mockResolvedValue(true);
  mocks.isServerKeyConfigured.mockResolvedValue(true);
});

describe("login route", () => {
  it("signs a registered account in normally", async () => {
    mocks.limit.mockResolvedValue([registeredUser()]);

    const response = await POST(request());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.user).toMatchObject({
      id: "student-1",
      email: body.email,
      credits: 5_000,
      guest: false,
    });
    expect(mocks.verifyPassword).toHaveBeenCalledWith(
      body.password,
      "registered-hash"
    );
    expect(mocks.setSessionCookie).toHaveBeenCalledTimes(1);
    expect(mocks.updateSet).toHaveBeenCalledTimes(1);
    expect(mocks.updateSet.mock.calls[0][0]).toMatchObject({
      lastLoginAt: expect.any(Number),
    });
    expect(mocks.updateSet.mock.calls[0][0].loginCount).toBeDefined();
    expect(mocks.updateWhere).toHaveBeenCalledTimes(1);
  });

  it("never signs in a guest identity", async () => {
    mocks.limit.mockResolvedValue([
      { ...registeredUser(), id: "guest-1", isGuest: 1 },
    ]);

    const response = await POST(request());
    const payload = await response.json();

    expect(response.status).toBe(401);
    expect(payload.error).toBe("Email or password is incorrect.");
    expect(mocks.createSession).not.toHaveBeenCalled();
    expect(mocks.setSessionCookie).not.toHaveBeenCalled();
    expect(mocks.updateSet).not.toHaveBeenCalled();
  });

  it("rejects an unknown email", async () => {
    mocks.limit.mockResolvedValue([]);

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.createSession).not.toHaveBeenCalled();
    expect(mocks.updateSet).not.toHaveBeenCalled();
  });

  it("rejects a wrong password", async () => {
    mocks.limit.mockResolvedValue([registeredUser()]);
    mocks.verifyPassword.mockResolvedValue(false);

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.createSession).not.toHaveBeenCalled();
    expect(mocks.updateSet).not.toHaveBeenCalled();
  });
});
