import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { jsonError } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import { z } from "zod";
import {
  migrateGuestWorkspace,
  type WorkspaceMigrationAgentRow,
  type WorkspaceMigrationMessageRow,
  type WorkspaceMigrationStore,
  type WorkspaceMigrationUploadRow,
} from "@/lib/workspace/migration";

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

function createDrizzleMigrationStore(
  db: Awaited<ReturnType<typeof getDb>>
): WorkspaceMigrationStore {
  return {
    async insertAgent(row: WorkspaceMigrationAgentRow) {
      await db.insert(agents).values(row).onConflictDoNothing();
    },
    async insertMessage(row: WorkspaceMigrationMessageRow) {
      await db.insert(messages).values(row).onConflictDoNothing();
    },
    async insertUpload(row: WorkspaceMigrationUploadRow) {
      await db.insert(uploads).values(row).onConflictDoNothing();
    },
  };
}

export async function POST(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const body = await req.json().catch(() => null);
  const parsed = migrateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid migration data.", 400);
  }

  const { agents: guestAgents, messages: guestMessages, uploads: guestUploads } =
    parsed.data;
  const db = await getDb();

  try {
    const result = await migrateGuestWorkspace(
      createDrizzleMigrationStore(db),
      {
        ownerId: viewer.id,
        agents: guestAgents,
        messages: guestMessages,
        uploads: guestUploads,
      }
    );
    return NextResponse.json({ agents: result.agents });
  } catch (error) {
    console.error("Guest workspace migration failed", error);
    return jsonError("Could not save your guest work. Try again.", 502);
  }
}
