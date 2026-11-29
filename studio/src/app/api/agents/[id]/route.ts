import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { getDeviceId, jsonError } from "@/lib/api";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const deviceId = getDeviceId(req);
  if (!deviceId) return jsonError("Missing device id.", 401);

  const db = await getDb();
  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.ownerId, deviceId)));

  if (!agent) return jsonError("Agent not found.", 404);

  await db.delete(messages).where(eq(messages.agentId, id));
  await db.delete(uploads).where(eq(uploads.agentId, id));
  await db.delete(agents).where(eq(agents.id, id));

  return NextResponse.json({ ok: true });
}
