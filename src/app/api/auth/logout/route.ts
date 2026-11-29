import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import { clearSessionCookie, getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (session) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.id, session.sessionId));
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
