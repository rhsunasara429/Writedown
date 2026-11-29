import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { getApiKey, jsonError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { runAgent } from "@/lib/runtime";
import { toAgent } from "@/lib/serialize";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const apiKey = await getApiKey(req);
  if (!apiKey) {
    return jsonError(
      "AI is not configured yet. Add a Gemini key in Settings and try again.",
      503
    );
  }

  const body = (await req.json().catch(() => null)) as { message?: string } | null;
  const message = body?.message?.trim() ?? "";
  if (!message) return jsonError("Write a message first.", 400);
  if (message.length > 8000) return jsonError("Message is too long.", 400);

  const db = await getDb();
  const [agentRow] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.ownerId, session.user.id)));
  if (!agentRow) return jsonError("Agent not found.", 404);

  const historyRows = await db
    .select()
    .from(messages)
    .where(eq(messages.agentId, id))
    .orderBy(desc(messages.createdAt))
    .limit(12);
  const history = historyRows.reverse().map((row) => ({
    role: row.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: row.content,
  }));

  const uploadRows = await db
    .select()
    .from(uploads)
    .where(eq(uploads.agentId, id))
    .orderBy(desc(uploads.createdAt))
    .limit(3);

  try {
    const result = await runAgent({
      apiKey,
      agent: toAgent(agentRow),
      history,
      uploads: uploadRows.map((upload) => ({
        filename: upload.filename,
        content: upload.content,
      })),
      message,
    });

    const now = Date.now();
    await db.insert(messages).values([
      {
        id: crypto.randomUUID(),
        agentId: id,
        role: "user",
        content: message,
        artifacts: "[]",
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        agentId: id,
        role: "assistant",
        content: result.reply,
        artifacts: JSON.stringify(result.artifacts),
        createdAt: now + 1,
      },
    ]);

    return NextResponse.json(result);
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "The agent failed to respond.",
      502
    );
  }
}
