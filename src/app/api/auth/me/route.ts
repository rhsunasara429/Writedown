import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { agents, messages, sessions, uploads, users } from "@/db/schema";
import {
  clearSessionCookie,
  getSession,
  getViewer,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";
import { isServerKeyConfigured, jsonError } from "@/lib/api";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);
  return NextResponse.json({
    user: viewer.user,
    aiReady: await isServerKeyConfigured(),
  });
}

const updateSchema = z
  .object({
    name: z.string().trim().min(2, "Your name needs at least 2 characters.").max(60),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(254)
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
  })
  .partial()
  .refine((value) => value.name !== undefined || value.email !== undefined, {
    message: "Nothing to update.",
  });

export async function PATCH(req: NextRequest) {
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Check your details.", 400);
  }

  const db = await getDb();
  if (parsed.data.email && parsed.data.email !== session.user.email) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(eq(users.email, parsed.data.email), ne(users.id, session.user.id))
      )
      .limit(1);
    if (existing) {
      return jsonError("That email is already used by another account.", 409);
    }
  }

  await db
    .update(users)
    .set(parsed.data)
    .where(eq(users.id, session.user.id));

  const [updated] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  return NextResponse.json({
    user: toPublicUser(updated),
    aiReady: await isServerKeyConfigured(),
  });
}

const deleteSchema = z.object({
  password: z.string().min(1).max(200),
});

export async function DELETE(req: NextRequest) {
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const body = await req.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Enter your password to delete the account.", 400);
  }

  const db = await getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  if (!user) return jsonError("Account not found.", 404);

  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return jsonError("Password is incorrect.", 401);
  }

  const owned = await db
    .select({ id: agents.id })
    .from(agents)
    .where(eq(agents.ownerId, user.id));
  const agentIds = owned.map((row) => row.id);

  if (agentIds.length) {
    await db.delete(messages).where(inArray(messages.agentId, agentIds));
    await db.delete(uploads).where(inArray(uploads.agentId, agentIds));
    await db.delete(agents).where(eq(agents.ownerId, user.id));
  }
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  await db.delete(users).where(eq(users.id, user.id));

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
