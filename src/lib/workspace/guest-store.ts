"use client";

import { useCallback, useEffect, useState } from "react";
import type { Agent, ChatMessage, UploadRecord, Skill, ThemeName } from "@/lib/types";

export interface GuestAgent extends Agent {
  id: string;
  createdAt: number;
}

export interface GuestWorkspace {
  agents: GuestAgent[];
  activeAgentId: string | null;
  messages: Record<string, ChatMessage[]>;
  uploads: Record<string, UploadRecord[]>;
}

const GUEST_WORKSPACE_STORAGE_KEY = "writedown:guest-workspace:v1";

export function createGuestWorkspace(): GuestWorkspace {
  return {
    agents: [],
    activeAgentId: null,
    messages: {},
    uploads: {},
  };
}

function loadGuestWorkspace(): GuestWorkspace {
  if (typeof window === "undefined") return createGuestWorkspace();
  try {
    const raw = window.sessionStorage.getItem(GUEST_WORKSPACE_STORAGE_KEY);
    if (!raw) return createGuestWorkspace();
    const parsed = JSON.parse(raw) as Partial<GuestWorkspace> | null;
    if (!parsed || !Array.isArray(parsed.agents)) return createGuestWorkspace();
    return {
      agents: parsed.agents,
      activeAgentId: parsed.activeAgentId ?? null,
      messages: parsed.messages ?? {},
      uploads: parsed.uploads ?? {},
    };
  } catch {
    return createGuestWorkspace();
  }
}

export function clearGuestWorkspaceStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(GUEST_WORKSPACE_STORAGE_KEY);
  } catch {
    // Storage may be unavailable in private browsing.
  }
}

export function useGuestWorkspace() {
  // sessionStorage survives refreshes but is scoped to this tab, so closing the
  // tab (or resetting the guest session) starts a fresh workspace.
  const [workspace, setWorkspace] = useState<GuestWorkspace>(loadGuestWorkspace);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        GUEST_WORKSPACE_STORAGE_KEY,
        JSON.stringify(workspace)
      );
    } catch {
      // Keep the in-memory workspace usable when storage is unavailable.
    }
  }, [workspace]);

  const reset = useCallback(() => {
    clearGuestWorkspaceStorage();
    setWorkspace(createGuestWorkspace());
  }, []);

  const addAgent = useCallback((agent: GuestAgent) => {
    setWorkspace((prev) => ({
      ...prev,
      agents: [agent, ...prev.agents],
      activeAgentId: agent.id,
      messages: { ...prev.messages, [agent.id]: [] },
      uploads: { ...prev.uploads, [agent.id]: [] },
    }));
  }, []);

  const updateAgent = useCallback((id: string, updates: Partial<GuestAgent>) => {
    setWorkspace((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    }));
  }, []);

  const deleteAgent = useCallback((id: string) => {
    setWorkspace((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [id]: _removedMessage, ...messages } = prev.messages;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [id]: _removedUpload, ...uploads } = prev.uploads;
      const newActiveId =
        prev.activeAgentId === id
          ? prev.agents.find((a) => a.id !== id)?.id ?? null
          : prev.activeAgentId;
      return {
        ...prev,
        agents: prev.agents.filter((a) => a.id !== id),
        activeAgentId: newActiveId,
        messages,
        uploads,
      };
    });
  }, []);

  const setActiveAgent = useCallback((id: string | null) => {
    setWorkspace((prev) => ({ ...prev, activeAgentId: id }));
  }, []);

  const addMessage = useCallback((agentId: string, message: ChatMessage) => {
    setWorkspace((prev) => ({
      ...prev,
      messages: {
        ...prev.messages,
        [agentId]: [...(prev.messages[agentId] ?? []), message],
      },
    }));
  }, []);

  const setMessages = useCallback((agentId: string, messages: ChatMessage[]) => {
    setWorkspace((prev) => ({
      ...prev,
      messages: { ...prev.messages, [agentId]: messages },
    }));
  }, []);

  const addUpload = useCallback((agentId: string, upload: UploadRecord) => {
    setWorkspace((prev) => ({
      ...prev,
      uploads: {
        ...prev.uploads,
        [agentId]: [...(prev.uploads[agentId] ?? []), upload],
      },
    }));
  }, []);

  const setUploads = useCallback((agentId: string, uploads: UploadRecord[]) => {
    setWorkspace((prev) => ({
      ...prev,
      uploads: { ...prev.uploads, [agentId]: uploads },
    }));
  }, []);

  const clearAgentData = useCallback((agentId: string) => {
    setWorkspace((prev) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [agentId]: _removedMessage, ...messages } = prev.messages;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [agentId]: _removedUpload, ...uploads } = prev.uploads;
      return { ...prev, messages, uploads };
    });
  }, []);

  return {
    workspace,
    reset,
    addAgent,
    updateAgent,
    deleteAgent,
    setActiveAgent,
    addMessage,
    setMessages,
    addUpload,
    setUploads,
    clearAgentData,
  };
}

export function createGuestAgent(input: {
  name: string;
  emoji: string;
  tagline: string;
  instructions: string;
  skills: Skill[];
  theme: ThemeName;
}): GuestAgent {
  return {
    id: crypto.randomUUID(),
    name: input.name,
    emoji: input.emoji,
    tagline: input.tagline,
    instructions: input.instructions,
    skills: input.skills,
    theme: input.theme,
    createdAt: Date.now(),
  };
}