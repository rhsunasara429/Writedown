import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents } from "@/db/schema";
import { designAgent } from "@/lib/agent-factory";
import { getApiKey, jsonError } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import { toAgent } from "@/lib/serialize";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const rows = await db
    .select()
    .from(agents)
    .where(eq(agents.ownerId, viewer.id))
    .orderBy(desc(agents.createdAt));

  return NextResponse.json({ agents: rows.map(toAgent) });
}

export async function POST(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const apiKey = await getApiKey(req);
  if (!apiKey) {
    return jsonError(
      "AI is not configured yet. Add a Gemini key in Settings to start building agents.",
      503
    );
  }

  const body = (await req.json().catch(() => null)) as { description?: string } | null;
  const description = body?.description?.trim() ?? "";
  if (description.length < 10) {
    return jsonError("Describe your agent in a few more words.", 400);
  }

  try {
    const spec = await designAgent(apiKey, description);
    const db = await getDb();
    const row = {
      id: crypto.randomUUID(),
      ownerId: viewer.id,
      name: spec.name,
      emoji: spec.emoji,
      tagline: spec.tagline,
      instructions: spec.instructions,
      skills: JSON.stringify(spec.skills),
      theme: spec.theme,
      createdAt: Date.now(),
    };
    await db.insert(agents).values(row);
    return NextResponse.json({ agent: toAgent(row) });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not create the agent.",
      502
    );
  }
}
