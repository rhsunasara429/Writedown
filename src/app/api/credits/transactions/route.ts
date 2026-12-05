import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { getViewer } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { createCreditEngine } from "@/lib/credits";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const engine = await createCreditEngine(db);
  const transactions = await engine.listTransactions(viewer.id, 100);
  return NextResponse.json({ transactions });
}
