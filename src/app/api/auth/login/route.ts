import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  claimDeviceAgents,
  createSession,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";
import { isServerKeyConfigured, jsonError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(254),
  password: z.string().min(1).max(200),
  deviceId: z.string().max(100).optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Enter your email and password.", 400);
  }

  const { email, password, deviceId } = parsed.data;
  const db = await getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return jsonError("Email or password is incorrect.", 401);
  }

  await claimDeviceAgents(user.id, deviceId);
  const { token, expiresAt } = await createSession(user.id);
  const res = NextResponse.json({
    user: toPublicUser(user),
    aiReady: await isServerKeyConfigured(),
  });
  setSessionCookie(res, token, expiresAt);
  return res;
}
