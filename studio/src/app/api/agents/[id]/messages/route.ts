import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, messages } from "@/db/schema";
import { getDeviceId, jsonError } from "@/lib/api";
import { toMessage } from "@/lib/serialize";

export async function GET(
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

  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.agentId, id))
    .orderBy(asc(messages.createdAt))
    .limit(200);

  return NextResponse.json({ messages: rows.map(toMessage) });
}
