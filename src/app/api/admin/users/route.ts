import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getAdminEmail, isAdminEmail } from "@/lib/admin";
import { jsonError } from "@/lib/api";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Owner-only registered-user overview for /admin/users.
 * Returns 401 when signed out and 403 for anyone who is not the ADMIN_EMAIL
 * owner (including when ADMIN_EMAIL is unset — access fails closed).
 * Guests (isGuest = 1) are always excluded.
 */
export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) {
    return jsonError("Sign in to view this page.", 401);
  }

  const adminEmail = await getAdminEmail();
  if (!isAdminEmail(session.user.email, adminEmail)) {
    return jsonError("This page is restricted to the owner.", 403);
  }

  const db = await getDb();
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
      loginCount: users.loginCount,
      credits: users.credits,
    })
    .from(users)
    .where(eq(users.isGuest, 0))
    .orderBy(desc(users.createdAt));

  const now = Date.now();
  const weekAgo = now - WEEK_MS;
  const mapped = rows.map((row) => ({
    ...row,
    lastLoginAt: row.lastLoginAt ?? null,
    loginCount: row.loginCount ?? 0,
  }));

  return NextResponse.json(
    {
      total: mapped.length,
      signupsLast7Days: mapped.filter((row) => row.createdAt >= weekAgo).length,
      activeLast7Days: mapped.filter(
        (row) => row.lastLoginAt !== null && row.lastLoginAt >= weekAgo
      ).length,
      users: mapped,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
