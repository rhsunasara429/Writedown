import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";
import { isServerKeyConfigured, jsonError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(254),
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Enter your email and password.", 400);
  }

  const { email, password } = parsed.data;
  const db = await getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, email), eq(users.isGuest, 0)))
    .limit(1);

  if (!user || user.isGuest === 1 || !(await verifyPassword(password, user.passwordHash))) {
    return jsonError("Email or password is incorrect.", 401);
  }

  // Record successful registered logins for the owner admin view. Failed
  // attempts returned above and never reach this update.
  const now = Date.now();
  await db
    .update(users)
    .set({
      lastLoginAt: now,
      loginCount: sql`${users.loginCount} + 1`,
    })
    .where(and(eq(users.id, user.id), eq(users.isGuest, 0)));

  const { token, expiresAt } = await createSession(user.id);
  const res = NextResponse.json({
    user: toPublicUser(user),
    aiReady: await isServerKeyConfigured(),
  });
  setSessionCookie(res, token, expiresAt);
  return res;
}
