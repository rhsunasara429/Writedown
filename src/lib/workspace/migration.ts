import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";

/**
 * Deterministic UUID for a migrated guest record. Including the owner and the
 * original guest record id makes every retry address the same row, so writes
 * can use INSERT ... ON CONFLICT DO NOTHING without creating duplicates or
 * touching records the authenticated user already owned.
 */
export async function stableMigrationId(
  kind: "agent" | "message" | "upload",
  ...parts: string[]
): Promise<string> {
  const input = ["writedown:migration:v1", kind, ...parts].join("\u0000");
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input))
  );
  const bytes = digest.slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50; // UUID version 5-style
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

export interface WorkspaceMigrationAgentRow {
  id: string;
  ownerId: string;
  name: string;
  emoji: string;
  tagline: string;
  instructions: string;
  skills: string;
  theme: string;
  createdAt: number;
}

export interface WorkspaceMigrationMessageRow {
  id: string;
  agentId: string;
  role: string;
  content: string;
  artifacts: string;
  createdAt: number;
}

export interface WorkspaceMigrationUploadRow {
  id: string;
  agentId: string;
  filename: string;
  content: string;
  createdAt: number;
}

/** Insert-only storage boundary. Implementations must ignore duplicate ids. */
export interface WorkspaceMigrationStore {
  insertAgent(row: WorkspaceMigrationAgentRow): Promise<void>;
  insertMessage(row: WorkspaceMigrationMessageRow): Promise<void>;
  insertUpload(row: WorkspaceMigrationUploadRow): Promise<void>;
}

export interface WorkspaceMigrationInput {
  ownerId: string;
  agents: Agent[];
  messages?: Record<string, ChatMessage[]>;
  uploads?: Record<string, UploadRecord[]>;
}

export interface WorkspaceMigrationResult {
  agents: Agent[];
}

/**
 * Copies a guest workspace into an authenticated account. Every record gets a
 * deterministic id scoped to the owner, so retries are idempotent and existing
 * authenticated agents, messages, and uploads are never overwritten.
 */
export async function migrateGuestWorkspace(
  store: WorkspaceMigrationStore,
  input: WorkspaceMigrationInput
): Promise<WorkspaceMigrationResult> {
  const agentIdMap = new Map<string, string>();
  const migratedAgents: Agent[] = [];

  for (const guestAgent of input.agents) {
    const id = await stableMigrationId("agent", input.ownerId, guestAgent.id);
    agentIdMap.set(guestAgent.id, id);

    await store.insertAgent({
      id,
      ownerId: input.ownerId,
      name: guestAgent.name,
      emoji: guestAgent.emoji,
      tagline: guestAgent.tagline,
      instructions: guestAgent.instructions,
      skills: JSON.stringify(guestAgent.skills),
      theme: guestAgent.theme,
      createdAt: guestAgent.createdAt,
    });

    migratedAgents.push({ ...guestAgent, id });
  }

  for (const [guestAgentId, messages] of Object.entries(
    input.messages ?? {}
  )) {
    const agentId = agentIdMap.get(guestAgentId);
    if (!agentId) continue;

    for (const message of messages) {
      const id = await stableMigrationId("message", agentId, message.id);
      await store.insertMessage({
        id,
        agentId,
        role: message.role,
        content: message.content,
        artifacts: JSON.stringify(message.artifacts),
        createdAt: message.createdAt,
      });
    }
  }

  for (const [guestAgentId, uploads] of Object.entries(input.uploads ?? {})) {
    const agentId = agentIdMap.get(guestAgentId);
    if (!agentId) continue;

    for (const upload of uploads) {
      const id = await stableMigrationId("upload", agentId, upload.id);
      await store.insertUpload({
        id,
        agentId,
        filename: upload.filename,
        content: upload.content ?? "",
        createdAt: upload.createdAt,
      });
    }
  }

  return { agents: migratedAgents };
}
