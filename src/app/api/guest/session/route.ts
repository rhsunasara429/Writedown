import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import { hashSessionToken } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import {
  clearGuestSessionCookie,
  createGuestFromRequest,
  getGuestFromRequest,
  GUEST_SESSION_COOKIE,
  GUEST_STARTER_CREDITS,
  GuestConfigError,
  GuestCreationLimitError,
  setGuestSessionCookie,
  type GuestUser,
} from "@/lib/guest-auth";

export const dynamic = "force-dynamic";

function sessionPayload(
  guest: GuestUser,
  extra: Record<string, unknown> = {}
) {
  return NextResponse.json(
    {
      guest,
      user: guest,
      credits: guest.credits ?? 0,
      starterAllowance: GUEST_STARTER_CREDITS,
      ...extra,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(req: NextRequest) {
  const session = await getGuestFromRequest(req);
  if (!session) return jsonError("No guest session found.", 401);
  return sessionPayload(session.guest);
}

export async function POST(req: NextRequest) {
  try {
    const result = await createGuestFromRequest(req);
    const res = sessionPayload(result.guest, { expiresAt: result.expiresAt });
    setGuestSessionCookie(res, result.token, result.expiresAt);
    return res;
  } catch (error) {
    if (error instanceof GuestCreationLimitError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "GUEST_CREATION_LIMIT",
          limit: error.limit,
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(Math.ceil(error.windowMs / 1000)),
          },
        }
      );
    }
    if (error instanceof GuestConfigError) {
      return jsonError(error.message, 503);
    }
    console.error("Guest session creation failed", error);
    return jsonError("Could not start a guest session. Try again.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const token = req.cookies.get(GUEST_SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.id, await hashSessionToken(token)));
  }
  const res = NextResponse.json({ ok: true });
  clearGuestSessionCookie(res);
  return res;
}
