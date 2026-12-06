import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { jsonError } from "@/lib/api";
import { createCreditEngine } from "@/lib/credits";
import {
  getGuestFromRequest,
  GUEST_STARTER_CREDITS,
} from "@/lib/guest-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getGuestFromRequest(req);
  if (!session) return jsonError("No guest session found.", 401);

  const db = await getDb();
  const engine = await createCreditEngine(db);
  const [credits, transactions] = await Promise.all([
    engine.getBalance(session.guest.id),
    engine.listTransactions(session.guest.id, 100),
  ]);

  return NextResponse.json(
    {
      guest: session.guest,
      credits: credits ?? 0,
      starterAllowance: GUEST_STARTER_CREDITS,
      transactions,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
