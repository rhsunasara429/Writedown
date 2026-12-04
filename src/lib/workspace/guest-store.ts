"use client";

import { useCallback, useState } from "react";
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

const initialState: GuestWorkspace = {
  agents: [],
  activeAgentId: null,
  messages: {},
  uploads: {},
};

export function createGuestWorkspace() {
  return { ...initialState };
}

export function useGuestWorkspace() {
  const [workspace, setWorkspace] = useState<GuestWorkspace>(initialState);

  const reset = useCallback(() => {
    setWorkspace(initialState);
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