import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { jsonError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { toAgent } from "@/lib/serialize";
import { SKILLS } from "@/lib/types";

const updateSchema = z
  .object({
    name: z.string().trim().min(1, "Give your agent a name.").max(60),
    emoji: z.string().trim().max(16),
    tagline: z.string().trim().max(200),
    instructions: z
      .string()
      .trim()
      .min(20, "Instructions need at least 20 characters.")
      .max(4000),
    skills: z.array(z.enum(SKILLS)).min(1, "Pick at least one skill."),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nothing to update.",
  });

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession(req);
  if (!session) return jsonError("Sign in to continue.", 401);

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Check the agent details.", 400);
  }

  const db = await getDb();
  const [agent] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.ownerId, session.user.id)))
    .limit(1);
  if (!agent) return jsonError("Agent not found.", 404);

  const updates: Record<string, string> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.emoji !== undefined) updates.emoji = parsed.data.emoji;
  if (parsed.data.tagline !== undefined) updates.tagline = parsed.data.tagline;
  if (parsed.data.instructions !== undefined) {
    updates.instructions = parsed.data.instructions;
  }
  if (parsed.data.skills !== undefined) {
    updates.skills = JSON.stringify(parsed.data.skills);
  }

  await db.update(agents).set(updates).where(eq(agents.id, id));

  const [updated] = await db
    .select()
    .from(agents)
    .where(eq(agents.id, id))
    .limit(1);

  return NextResponse.json({ agent: toAgent(updated) });
}

export async function DELETE(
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

  await db.delete(messages).where(eq(messages.agentId, id));
  await db.delete(uploads).where(eq(uploads.agentId, id));
  await db.delete(agents).where(eq(agents.id, id));

  return NextResponse.json({ ok: true });
}
