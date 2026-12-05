import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { getViewer } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { createCreditEngine, remainingTaskEstimates } from "@/lib/credits";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const engine = await createCreditEngine(db);

  // Idempotently grant the one-time starter allowance to existing users.
  await engine.grantStarter(viewer.id);

  const balance = await engine.getBalance(viewer.id);
  const credits = balance ?? 0;
  return NextResponse.json({
    credits,
    tasksRemaining: remainingTaskEstimates(credits),
  });
}
