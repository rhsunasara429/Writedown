import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, uploads } from "@/db/schema";
import { jsonError } from "@/lib/api";
import { getSession } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.ownerId, session.user.id)));
  if (!agent) return jsonError("Agent not found.", 404);

  const rows = await db
    .select({
      id: uploads.id,
      filename: uploads.filename,
      createdAt: uploads.createdAt,
    })
    .from(uploads)
    .where(eq(uploads.agentId, id))
    .orderBy(desc(uploads.createdAt))
    .limit(50);

  return NextResponse.json({ uploads: rows });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.ownerId, session.user.id)));
  if (!agent) return jsonError("Agent not found.", 404);

  const body = (await req.json().catch(() => null)) as
    | { filename?: string; text?: string }
    | null;
  const filename = body?.filename?.trim() ?? "";
  const text = body?.text?.trim() ?? "";
  if (!filename) return jsonError("Missing file name.", 400);
  if (text.length < 10) return jsonError("Could not read text from that file.", 400);
  if (text.length > 200000) return jsonError("That file is too large (200k character limit).", 400);

  const row = {
    id: crypto.randomUUID(),
    agentId: id,
    filename: filename.slice(0, 200),
    content: text.slice(0, 200000),
    createdAt: Date.now(),
  };
  await db.insert(uploads).values(row);

  return NextResponse.json({
    upload: { id: row.id, filename: row.filename, createdAt: row.createdAt },
  });
}
