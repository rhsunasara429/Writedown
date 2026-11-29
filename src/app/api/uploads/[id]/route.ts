import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, uploads } from "@/db/schema";
import { jsonError } from "@/lib/api";
import { getSession } from "@/lib/auth";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const [row] = await db
    .select({ id: uploads.id })
    .from(uploads)
    .innerJoin(agents, eq(uploads.agentId, agents.id))
    .where(and(eq(uploads.id, id), eq(agents.ownerId, session.user.id)))
    .limit(1);
  if (!row) return jsonError("File not found.", 404);

  await db.delete(uploads).where(eq(uploads.id, id));
  return NextResponse.json({ ok: true });
}
