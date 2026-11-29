import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { getSession, hashPassword, verifyPassword } from "@/lib/auth";
import { jsonError } from "@/lib/api";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(200),
  newPassword: z.string().min(8, "Use at least 8 characters.").max(200),
});

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const body = await req.json().catch(() => null);
  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Check your password.", 400);
  }

  const db = await getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  if (!user) return jsonError("Account not found.", 404);

  if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return jsonError("Current password is incorrect.", 401);
  }
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return jsonError("Choose a password you have not used before.", 400);
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.newPassword) })
    .where(eq(users.id, user.id));

  await db
    .delete(sessions)
    .where(
      and(eq(sessions.userId, user.id), ne(sessions.id, session.sessionId))
    );

  return NextResponse.json({ ok: true });
}
