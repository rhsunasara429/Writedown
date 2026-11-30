import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { getViewer } from "@/lib/auth";
import { jsonError } from "@/lib/api";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const agentRows = await db
    .select()
    .from(agents)
    .where(eq(agents.ownerId, viewer.id));
  const agentIds = agentRows.map((row) => row.id);

  const messageRows = agentIds.length
    ? await db
        .select()
        .from(messages)
        .where(inArray(messages.agentId, agentIds))
        .orderBy(asc(messages.createdAt))
    : [];
  const uploadRows = agentIds.length
    ? await db
        .select()
        .from(uploads)
        .where(inArray(uploads.agentId, agentIds))
        .orderBy(asc(uploads.createdAt))
    : [];

  const payload = {
    app: "Writedown",
    exportedAt: new Date().toISOString(),
    account: viewer.user,
    agents: agentRows,
    messages: messageRows,
    uploads: uploadRows,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="writedown-export-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}
