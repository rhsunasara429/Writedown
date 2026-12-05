import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  hashPassword,
  setSessionCookie,
  toPublicUser,
  grantStarterCredits,
} from "@/lib/auth";
import { isServerKeyConfigured, jsonError } from "@/lib/api";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Your name needs at least 2 characters.").max(60),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(254)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Check your details.", 400);
  }

  const { name, email, password } = parsed.data;
  const db = await getDb();

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing) {
    return jsonError("An account with this email already exists. Try signing in.", 409);
  }

  const row = {
    id: crypto.randomUUID(),
    email,
    name,
    passwordHash: await hashPassword(password),
    createdAt: Date.now(),
  };

  try {
    await db.insert(users).values(row);
  } catch {
    return jsonError("An account with this email already exists. Try signing in.", 409);
  }

  const balance = await grantStarterCredits(db, row.id);
  const { token, expiresAt } = await createSession(row.id);
  const res = NextResponse.json({
    user: toPublicUser({ ...row, credits: balance, creditsStarterGranted: 1 }),
    aiReady: await isServerKeyConfigured(),
  });
  setSessionCookie(res, token, expiresAt);
  return res;
}
