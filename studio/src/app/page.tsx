"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";
import { apiFetch } from "@/lib/client";
import { extractText } from "@/lib/extract";
import AgentSidebar from "@/components/AgentSidebar";
import ChatPanel from "@/components/ChatPanel";
import CreateAgentModal from "@/components/CreateAgentModal";
import SettingsModal from "@/components/SettingsModal";

export default function Home() {
  const [deviceId, setDeviceId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploads, setUploads] = useState<UploadRecord[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let id = localStorage.getItem("studio-device");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("studio-device", id);
    }
    const key = localStorage.getItem("studio-key") ?? "";
    setDeviceId(id);
    setApiKey(key);
    setReady(true);
    if (!key) setShowSettings(true);
  }, []);

  const refreshAgents = useCallback(async (id: string, key: string) => {
    try {
      const data = await apiFetch<{ agents: Agent[] }>("/api/agents", id, key);
      setAgents(data.agents);
      setActiveId((current) => current ?? data.agents[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your agents.");
    } finally {
      setLoadingAgents(false);
    }
  }, []);

  useEffect(() => {
    if (ready && deviceId) void refreshAgents(deviceId, apiKey);
  }, [ready, deviceId, apiKey, refreshAgents]);

  const activeAgent = useMemo(
    () => agents.find((agent) => agent.id === activeId) ?? null,
    [agents, activeId]
  );

  useEffect(() => {
    if (!activeAgent || !deviceId) {
      setMessages([]);
      setUploads([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [messageData, uploadData] = await Promise.all([
          apiFetch<{ messages: ChatMessage[] }>(
            `/api/agents/${activeAgent.id}/messages`,
            deviceId,
            apiKey
          ),
          apiFetch<{ uploads: UploadRecord[] }>(
            `/api/agents/${activeAgent.id}/uploads`,
            deviceId,
            apiKey
          ),
        ]);
        if (!cancelled) {
          setMessages(messageData.messages);
          setUploads(uploadData.uploads);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load this agent.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeAgent, deviceId, apiKey]);

  async function handleCreate(description: string) {
    setCreateBusy(true);
    setCreateError("");
    try {
      const data = await apiFetch<{ agent: Agent }>("/api/agents", deviceId, apiKey, {
        method: "POST",
        body: JSON.stringify({ description }),
      });
      setAgents((current) => [data.agent, ...current]);
      setActiveId(data.agent.id);
      setShowCreate(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not create the agent.");
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleDelete() {
    if (!activeAgent) return;
    if (!window.confirm(`Delete "${activeAgent.name}" and its chats?`)) return;
    try {
      await apiFetch(`/api/agents/${activeAgent.id}`, deviceId, apiKey, {
        method: "DELETE",
      });
      setAgents((current) => current.filter((agent) => agent.id !== activeAgent.id));
      setActiveId((current) => {
        if (current !== activeAgent.id) return current;
        const remaining = agents.filter((agent) => agent.id !== activeAgent.id);
        return remaining[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the agent.");
    }
  }

  async function handleSend(text: string) {
    if (!activeAgent || sending) return;
    const optimistic: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      artifacts: [],
      createdAt: Date.now(),
    };
    setMessages((current) => [...current, optimistic]);
    setSending(true);
    setError("");
    try {
      const data = await apiFetch<{
        reply: string;
        artifacts: ChatMessage["artifacts"];
      }>(`/api/agents/${activeAgent.id}/chat`, deviceId, apiKey, {
        method: "POST",
        body: JSON.stringify({ message: text }),
      });
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply,
          artifacts: data.artifacts,
          createdAt: Date.now(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The agent failed to respond.");
    } finally {
      setSending(false);
    }
  }

  async function handleUpload(file: File) {
    if (!activeAgent) return;
    setUploading(true);
    setError("");
    try {
      const text = await extractText(file);
      const data = await apiFetch<{ upload: UploadRecord }>(
        `/api/agents/${activeAgent.id}/uploads`,
        deviceId,
        apiKey,
        { method: "POST", body: JSON.stringify({ filename: file.name, text }) }
      );
      setUploads((current) => [data.upload, ...current]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that file.");
    } finally {
      setUploading(false);
    }
  }

  function saveKey(key: string) {
    localStorage.setItem("studio-key", key);
    setApiKey(key);
    setShowSettings(false);
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-zinc-950 text-zinc-100">
      <AgentSidebar
        agents={agents}
        activeId={activeId}
        loading={loadingAgents}
        hasKey={Boolean(apiKey)}
        onSelect={setActiveId}
        onCreate={() => {
          setCreateError("");
          setShowCreate(true);
        }}
        onSettings={() => setShowSettings(true)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {error && (
          <div className="flex items-center justify-between gap-4 border-b border-red-900/50 bg-red-950/40 px-5 py-2 text-xs text-red-300">
            <span>{error}</span>
            <button
              onClick={() => setError("")}
              className="text-red-400 hover:text-red-200"
            >
              Dismiss
            </button>
          </div>
        )}

        {!apiKey && (
          <div className="flex items-center justify-between gap-4 border-b border-amber-900/40 bg-amber-950/30 px-5 py-2 text-xs text-amber-300">
            <span>Add your free Gemini API key to start.</span>
            <button
              onClick={() => setShowSettings(true)}
              className="rounded-lg border border-amber-700 px-2.5 py-1 text-amber-200 hover:bg-amber-900/40"
            >
              Add key
            </button>
          </div>
        )}

        {activeAgent ? (
          <ChatPanel
            agent={activeAgent}
            messages={messages}
            uploads={uploads}
            sending={sending}
            uploading={uploading}
            onSend={handleSend}
            onUpload={handleUpload}
            onDelete={handleDelete}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="text-3xl font-semibold text-zinc-200">Build your first agent</p>
            <p className="mt-2 max-w-md text-sm text-zinc-500">
              Describe what you want in plain language. Your agent gets instructions, skills,
              and a workspace of its own.
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
            >
              + New agent
            </button>
          </div>
        )}
      </main>

      <CreateAgentModal
        open={showCreate}
        busy={createBusy}
        error={createError}
        onClose={() => setShowCreate(false)}
        onCreate={handleCreate}
      />
      <SettingsModal
        open={showSettings}
        initialKey={apiKey}
        onClose={() => setShowSettings(false)}
        onSave={saveKey}
      />
    </div>
  );
}
