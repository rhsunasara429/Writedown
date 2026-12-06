import { describe, expect, it } from "vitest";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";
import {
  migrateGuestWorkspace,
  stableMigrationId,
  type WorkspaceMigrationAgentRow,
  type WorkspaceMigrationMessageRow,
  type WorkspaceMigrationStore,
  type WorkspaceMigrationUploadRow,
} from "./migration";

class MemoryWorkspaceMigrationStore implements WorkspaceMigrationStore {
  readonly agents = new Map<string, WorkspaceMigrationAgentRow>();
  readonly messages = new Map<string, WorkspaceMigrationMessageRow>();
  readonly uploads = new Map<string, WorkspaceMigrationUploadRow>();

  async insertAgent(row: WorkspaceMigrationAgentRow) {
    if (!this.agents.has(row.id)) this.agents.set(row.id, { ...row });
  }

  async insertMessage(row: WorkspaceMigrationMessageRow) {
    if (!this.messages.has(row.id)) this.messages.set(row.id, { ...row });
  }

  async insertUpload(row: WorkspaceMigrationUploadRow) {
    if (!this.uploads.has(row.id)) this.uploads.set(row.id, { ...row });
  }
}

function agent(overrides: Partial<Agent> = {}): Agent {
  return {
    id: crypto.randomUUID(),
    name: "Study Coach",
    emoji: "📘",
    tagline: "Patient coach",
    instructions:
      "You are a patient study coach. Explain concepts clearly and briefly.",
    skills: ["chat"],
    theme: "midnight",
    createdAt: 1_700_000_000_000,
    ...overrides,
  };
}

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role: "user",
    content: "Explain database normalization.",
    artifacts: [],
    createdAt: 1_700_000_000_100,
    ...overrides,
  };
}

function upload(overrides: Partial<UploadRecord> = {}): UploadRecord {
  return {
    id: crypto.randomUUID(),
    filename: "lecture-notes.pdf",
    createdAt: 1_700_000_000_200,
    charCount: 120,
    content: "Normalization notes",
    ...overrides,
  };
}

describe("guest workspace migration", () => {
  it("migrates agents, messages, and uploads without duplication", async () => {
    const store = new MemoryWorkspaceMigrationStore();
    const guestAgent = agent();
    const guestMessage = message();
    const guestUpload = upload();
    const input = {
      ownerId: "student-1",
      agents: [guestAgent],
      messages: { [guestAgent.id]: [guestMessage] },
      uploads: { [guestAgent.id]: [guestUpload] },
    };

    const first = await migrateGuestWorkspace(store, input);
    const second = await migrateGuestWorkspace(store, input);

    expect(first.agents).toHaveLength(1);
    expect(second.agents).toHaveLength(1);
    expect(store.agents.size).toBe(1);
    expect(store.messages.size).toBe(1);
    expect(store.uploads.size).toBe(1);

    const migratedAgent = Array.from(store.agents.values())[0];
    const migratedMessage = Array.from(store.messages.values())[0];
    const migratedUpload = Array.from(store.uploads.values())[0];

    expect(migratedAgent).toMatchObject({
      ownerId: "student-1",
      name: guestAgent.name,
      instructions: guestAgent.instructions,
      skills: JSON.stringify(guestAgent.skills),
      createdAt: guestAgent.createdAt,
    });
    expect(migratedMessage.agentId).toBe(migratedAgent.id);
    expect(migratedMessage).toMatchObject({
      role: guestMessage.role,
      content: guestMessage.content,
      artifacts: JSON.stringify(guestMessage.artifacts),
      createdAt: guestMessage.createdAt,
    });
    expect(migratedUpload.agentId).toBe(migratedAgent.id);
    expect(migratedUpload).toMatchObject({
      filename: guestUpload.filename,
      content: guestUpload.content,
      createdAt: guestUpload.createdAt,
    });

    // Migrated records use deterministic ids, so a retry returns the same ids.
    expect(second.agents[0].id).toBe(first.agents[0].id);
  });

  it("does not touch agents already owned by the authenticated account", async () => {
    const store = new MemoryWorkspaceMigrationStore();
    const existing: WorkspaceMigrationAgentRow = {
      id: crypto.randomUUID(),
      ownerId: "student-1",
      name: "Existing Agent",
      emoji: "🧠",
      tagline: "Already here",
      instructions: "These are existing instructions for the authenticated user.",
      skills: JSON.stringify(["chat"]),
      theme: "midnight",
      createdAt: 1_600_000_000_000,
    };
    store.agents.set(existing.id, existing);

    const guestAgent = agent();
    await migrateGuestWorkspace(store, {
      ownerId: "student-1",
      agents: [guestAgent],
      messages: {},
      uploads: {},
    });

    expect(store.agents.get(existing.id)).toEqual(existing);
    expect(store.agents.size).toBe(2);
  });

  it("scopes deterministic ids to the owner", async () => {
    const guestAgent = agent();
    const idForStudentOne = await stableMigrationId(
      "agent",
      "student-1",
      guestAgent.id
    );
    const idForStudentTwo = await stableMigrationId(
      "agent",
      "student-2",
      guestAgent.id
    );

    expect(idForStudentOne).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
    expect(idForStudentTwo).not.toBe(idForStudentOne);
  });

  it("ignores messages and uploads for agents that were not migrated", async () => {
    const store = new MemoryWorkspaceMigrationStore();
    const missingAgentId = crypto.randomUUID();

    await migrateGuestWorkspace(store, {
      ownerId: "student-1",
      agents: [],
      messages: { [missingAgentId]: [message()] },
      uploads: { [missingAgentId]: [upload()] },
    });

    expect(store.messages.size).toBe(0);
    expect(store.uploads.size).toBe(0);
  });
});
