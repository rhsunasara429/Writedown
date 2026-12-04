import { NextResponse } from "next/server";
import { isServerKeyConfigured } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Public status endpoint so guests can see that AI is included too.
 * It never exposes the key itself.
 */
export async function GET() {
  return NextResponse.json(
    { aiReady: await isServerKeyConfigured() },
    { headers: { "cache-control": "no-store" } }
  );
}
