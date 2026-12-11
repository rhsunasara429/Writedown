import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  GUEST_SESSION_COOKIE,
  GuestConversionError,
  clearGuestSessionCookie,
  convertGuestToAccount,
} from "@/lib/guest-auth";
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

  const guestToken = req.cookies.get(GUEST_SESSION_COOKIE)?.value;
  if (guestToken) {
    try {
      const { user, token, expiresAt } = await convertGuestToAccount(req, db, {
        name,
        email,
        passwordHash: await hashPassword(password),
      });
      const res = NextResponse.json(
        { user, aiReady: await isServerKeyConfigured() },
        { headers: { "Cache-Control": "no-store" } }
      );
      setSessionCookie(res, token, expiresAt);
      // The guest identity is consumed: stop the client from sending it.
      clearGuestSessionCookie(res);
      return res;
    } catch (error) {
      if (error instanceof GuestConversionError) {
        if (error.code === "email_in_use") {
          return jsonError(
            "An account with this email already exists. Try signing in.",
            409
          );
        }
        if (error.code !== "no_guest_session") {
          return jsonError("Account creation failed. Try again.", 500);
        }
        // The cookie is stale or already expired. Fall through to a normal
        // signup; the stale guest cookie is cleared with the response.
      } else {
        console.error("Guest conversion failed", error);
        return jsonError("Account creation failed. Try again.", 500);
      }
    }
  }

  const now = Date.now();
  const row = {
    id: crypto.randomUUID(),
    email,
    name,
    passwordHash: await hashPassword(password),
    createdAt: now,
    // Sign-up also opens the first session, so it counts as the first login.
    lastLoginAt: now,
    loginCount: 1,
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
  if (guestToken) clearGuestSessionCookie(res);
  return res;
}
