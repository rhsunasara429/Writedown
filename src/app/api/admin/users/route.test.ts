import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  orderBy: vi.fn(),
  getSession: vi.fn(),
  getAdminEmail: vi.fn(),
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
  getSession: mocks.getSession,
}));

vi.mock("@/lib/admin", () => ({
  getAdminEmail: mocks.getAdminEmail,
  isAdminEmail: (email: string, adminEmail: string) =>
    Boolean(adminEmail) &&
    email.trim().toLowerCase() === adminEmail.toLowerCase(),
}));

vi.mock("@/lib/api", () => ({
  jsonError: mocks.jsonError,
}));

import { GET } from "./route";

const DAY_MS = 24 * 60 * 60 * 1000;
const OWNER_EMAIL = "owner@example.com";

function request() {
  return new NextRequest("http://localhost/api/admin/users");
}

function sessionFor(email: string) {
  return {
    sessionId: "session-1",
    user: {
      id: "owner-1",
      name: "Owner",
      email,
      createdAt: Date.now() - 30 * DAY_MS,
      credits: 7_500,
      guest: false,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getDb.mockResolvedValue({
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({ orderBy: mocks.orderBy })),
      })),
    })),
  });
  mocks.getAdminEmail.mockResolvedValue(OWNER_EMAIL);
});

describe("admin users route", () => {
  it("returns 401 when signed out", async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(mocks.orderBy).not.toHaveBeenCalled();
  });

  it("returns 403 for a signed-in non-owner", async () => {
    mocks.getSession.mockResolvedValue(sessionFor("student@college.edu"));

    const response = await GET(request());

    expect(response.status).toBe(403);
    expect(mocks.orderBy).not.toHaveBeenCalled();
  });

  it("fails closed with 403 when ADMIN_EMAIL is unset", async () => {
    mocks.getSession.mockResolvedValue(sessionFor(OWNER_EMAIL));
    mocks.getAdminEmail.mockResolvedValue("");

    const response = await GET(request());

    expect(response.status).toBe(403);
    expect(mocks.orderBy).not.toHaveBeenCalled();
  });

  it("returns totals and the newest-first list to the owner", async () => {
    const now = Date.now();
    mocks.getSession.mockResolvedValue(sessionFor("Owner@Example.com"));
    mocks.orderBy.mockResolvedValue([
      {
        id: "user-recent",
        name: "Recent Student",
        email: "recent@college.edu",
        createdAt: now - DAY_MS,
        lastLoginAt: now - 60_000,
        loginCount: 4,
        credits: 6_500,
      },
      {
        id: "user-old",
        name: "Older Student",
        email: "older@college.edu",
        createdAt: now - 30 * DAY_MS,
        lastLoginAt: null,
        loginCount: 0,
        credits: 7_500,
      },
    ]);

    const response = await GET(request());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(payload.total).toBe(2);
    expect(payload.signupsLast7Days).toBe(1);
    expect(payload.activeLast7Days).toBe(1);
    expect(payload.users[0]).toMatchObject({
      email: "recent@college.edu",
      loginCount: 4,
    });
    expect(payload.users[1]).toMatchObject({
      email: "older@college.edu",
      lastLoginAt: null,
      loginCount: 0,
    });
  });
});
