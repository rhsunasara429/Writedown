import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { jsonError } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import { z } from "zod";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";

const messageSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  artifacts: z.array(
    z.union([
      z.object({ kind: z.literal("pptx"), deck: z.any() }),
      z.object({ kind: z.literal("docx"), report: z.any() }),
    ])
  ),
  createdAt: z.number().int().positive(),
});

const uploadSchema = z.object({
  id: z.string().uuid(),
  filename: z.string().min(1).max(200),
  createdAt: z.number().int().positive(),
  charCount: z.number().int().optional(),
  agentId: z.string().uuid().optional(),
  agentName: z.string().optional(),
  agentEmoji: z.string().optional(),
  content: z.string().optional(),
});

const migrateSchema = z.object({
  agents: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string().min(1).max(60),
      emoji: z.string().max(16).default(""),
      tagline: z.string().max(200).default(""),
      instructions: z.string().min(20).max(4000),
      skills: z.array(z.enum(["ppt", "report", "chat", "web"])).default(["chat"]),
      theme: z.enum(["midnight", "light", "sunset"]).default("midnight"),
      createdAt: z.number().int().positive(),
    })
  ),
  messages: z.record(z.string(), messageSchema.array()).optional(),
  uploads: z.record(z.string(), uploadSchema.array()).optional(),
});

type GuestMessages = Record<string, ChatMessage[]>;
type GuestUploads = Record<string, UploadRecord[]>;

export async function POST(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const body = await req.json().catch(() => null);
  const parsed = migrateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid migration data.", 400);
  }

  const { agents: guestAgents, messages: guestMessages, uploads: guestUploads } = parsed.data;
  const db = await getDb();

  try {
    // Use a transaction-like approach: create agents first, then messages and uploads
    const migratedAgents: Agent[] = [];
    const agentIdMap = new Map<string, string>(); // guestId -> newId

    // Create agents for the authenticated user
    for (const guestAgent of guestAgents) {
      const newId = crypto.randomUUID();
      agentIdMap.set(guestAgent.id, newId);

      const row = {
        id: newId,
        ownerId: viewer.id,
        name: guestAgent.name,
        emoji: guestAgent.emoji,
        tagline: guestAgent.tagline,
        instructions: guestAgent.instructions,
        skills: JSON.stringify(guestAgent.skills),
        theme: guestAgent.theme,
        createdAt: guestAgent.createdAt,
      };
      await db.insert(agents).values(row);
      migratedAgents.push({
        id: newId,
        name: guestAgent.name,
        emoji: guestAgent.emoji,
        tagline: guestAgent.tagline,
        instructions: guestAgent.instructions,
        skills: guestAgent.skills,
        theme: guestAgent.theme,
        createdAt: guestAgent.createdAt,
      });
    }

    // Migrate messages if provided
    if (guestMessages) {
      const typedGuestMessages = guestMessages as GuestMessages;
      for (const [guestAgentId, msgs] of Object.entries(typedGuestMessages)) {
        const newAgentId = agentIdMap.get(guestAgentId);
        if (!newAgentId) continue; // Skip if agent wasn't migrated

        const messageRows = msgs.map((msg) => ({
          id: crypto.randomUUID(),
          agentId: newAgentId,
          role: msg.role,
          content: msg.content,
          artifacts: JSON.stringify(msg.artifacts),
          createdAt: msg.createdAt,
        }));

        if (messageRows.length > 0) {
          await db.insert(messages).values(messageRows);
        }
      }
    }

    // Migrate uploads if provided
    if (guestUploads) {
      const typedGuestUploads = guestUploads as GuestUploads;
      for (const [guestAgentId, upls] of Object.entries(typedGuestUploads)) {
        const newAgentId = agentIdMap.get(guestAgentId);
        if (!newAgentId) continue;

        const uploadRows = upls.map((upload) => ({
          id: crypto.randomUUID(),
          agentId: newAgentId,
          filename: upload.filename,
          content: upload.content ?? "",
          createdAt: upload.createdAt,
        }));

        if (uploadRows.length > 0) {
          await db.insert(uploads).values(uploadRows);
        }
      }
    }

    return NextResponse.json({ agents: migratedAgents });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Migration failed.",
      502
    );
  }
}