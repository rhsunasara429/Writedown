import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, uploads } from "@/db/schema";
import { jsonError } from "@/lib/api";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const rows = await db
    .select({
      id: uploads.id,
      filename: uploads.filename,
      createdAt: uploads.createdAt,
      agentId: agents.id,
      agentName: agents.name,
      agentEmoji: agents.emoji,
    })
    .from(uploads)
    .innerJoin(agents, eq(uploads.agentId, agents.id))
    .where(eq(agents.ownerId, session.user.id))
    .orderBy(desc(uploads.createdAt))
    .limit(100);

  return NextResponse.json({ uploads: rows });
}
