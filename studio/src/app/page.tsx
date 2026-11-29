"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Agent, ChatMessage, UploadRecord } from "@/lib/types";
import { apiFetch } from "@/lib/client";
import { extractText } from "@/lib/extract";
import AgentSidebar, { type NavTab } from "@/components/AgentSidebar";
import ChatPanel from "@/components/ChatPanel";
import CreateAgentModal from "@/components/CreateAgentModal";
import HomeHero from "@/components/HomeHero";
import SettingsModal from "@/components/SettingsModal";
import { MenuIcon, MoonIcon, NotesIcon, SunIcon } from "@/components/Icons";

export default function Home() {
  const [deviceId, setDeviceId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploads, setUploads] = useState<UploadRecord[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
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
    const savedTheme = localStorage.getItem("studio-theme");
    const isDark = savedTheme === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);

    setDeviceId(id);
    setApiKey(key);
    setReady(true);
  }, []);

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("studio-theme", next ? "dark" : "light");
  }

  const refreshAgents = useCallback(async (id: string, key: string) => {
    try {
      const data = await apiFetch<{ agents: Agent[] }>("/api/agents", id, key);
      setAgents(data.agents);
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
    if (!apiKey) {
      setShowSettings(true);
      setCreateError("Please add your Gemini API key first.");
      return;
    }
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
      setActiveId(null);
      setActiveTab("home");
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
    setCreateError("");
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F8F7FF] text-[#0F102B] dark:bg-[#0b0b14] dark:text-zinc-100">
      <AgentSidebar
        agents={agents}
        activeId={activeId}
        activeTab={activeTab}
        loading={loadingAgents}
        hasKey={Boolean(apiKey)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onNavigate={(tab) => {
          setActiveId(null);
          setActiveTab(tab);
        }}
        onSelectAgent={(id) => {
          setActiveId(id);
        }}
        onCreate={() => {
          setCreateError("");
          setShowCreate(true);
        }}
        onSettings={() => setShowSettings(true)}
      />

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Subtle organic lavender blobs */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 400"
          className="pointer-events-none absolute -top-20 -left-16 h-80 w-80 text-[#EAE4FF] opacity-80 dark:text-violet-950/30"
        >
          <path
            fill="currentColor"
            d="M46.5,-62.3C60.7,-54.1,72.9,-41.4,78.4,-26.1C83.9,-10.8,82.8,7.1,76.3,22.4C69.8,37.7,57.9,50.5,43.8,59.7C29.7,68.9,13.4,74.5,-2.3,77.7C-18,80.9,-33.1,81.7,-46.3,74.2C-59.5,66.7,-70.7,50.9,-76.5,33.7C-82.3,16.5,-82.7,-2.2,-76.4,-18.3C-70.1,-34.4,-57.1,-47.9,-42.6,-56C-28.1,-64.1,-12.1,-66.8,2.3,-70C16.8,-73.2,32.3,-70.5,46.5,-62.3Z"
            transform="translate(200 200)"
          />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 400 400"
          className="pointer-events-none absolute -right-20 -bottom-24 h-96 w-96 text-[#EAE4FF] opacity-80 dark:text-violet-950/30"
        >
          <path
            fill="currentColor"
            d="M42.3,-59.8C55.1,-50.6,66,-38.8,72.3,-24.7C78.6,-10.6,80.4,5.8,75.4,20.2C70.4,34.6,58.6,47,44.9,56.6C31.2,66.2,15.6,73,-0.6,73.9C-16.8,74.7,-33.6,69.6,-47.3,59.9C-61,50.2,-71.6,35.9,-76.2,19.7C-80.8,3.5,-79.4,-14.6,-71.3,-29.2C-63.2,-43.8,-48.4,-54.9,-33.4,-63.2C-18.4,-71.5,-3.2,-77,10.7,-74.5C24.6,-72,29.5,-69,42.3,-59.8Z"
            transform="translate(200 200)"
          />
        </svg>

        {/* Mobile menu button */}
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="absolute top-3.5 left-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#EAE8F5] bg-white text-[#2A2C42] shadow-2xs md:hidden dark:border-zinc-800 dark:bg-[#171726] dark:text-zinc-200"
        >
          <MenuIcon className="h-4 w-4" />
        </button>

        {/* Top-right theme toggle */}
        <button
          onClick={toggleTheme}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          className="absolute top-3.5 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#EAE8F5] bg-white text-[#2A2C42] shadow-2xs transition hover:border-[#C9BFF8] dark:border-zinc-800 dark:bg-[#171726] dark:text-zinc-200"
        >
          {darkMode ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
        </button>

        {error && (
          <div className="relative z-10 flex items-center justify-between gap-4 border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span>
            <button
              onClick={() => setError("")}
              className="font-medium text-red-500 hover:text-red-700 dark:text-red-400"
            >
              Dismiss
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
        ) : activeTab === "history" ? (
          <div className="relative z-10 flex-1 overflow-y-auto px-6 py-12">
            <div className="mx-auto max-w-4xl">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F102B] dark:text-white">
                    Assistant History
                  </h1>
                  <p className="mt-1 text-sm text-[#5D6075] dark:text-zinc-400">
                    Reopen any study assistant you created or start a new one.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setCreateError("");
                    setShowCreate(true);
                  }}
                  className="rounded-full bg-[#6D3DF6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5A2BE0]"
                >
                  + New Agent
                </button>
              </div>

              {agents.length === 0 ? (
                <div className="mt-12 rounded-2xl border border-[#EAE8F5] bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#171726]">
                  <p className="text-base font-semibold text-[#0F102B] dark:text-white">
                    No assistants yet
                  </p>
                  <p className="mt-1 text-sm text-[#5D6075] dark:text-zinc-400">
                    Head back to Home or click New Agent to create your first study assistant.
                  </p>
                </div>
              ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {agents.map((agent) => (
                    <button
                      key={agent.id}
                      onClick={() => setActiveId(agent.id)}
                      className="flex flex-col rounded-2xl border border-[#EAE8F5] bg-white p-5 text-left shadow-2xs transition hover:border-[#C5B4FA] hover:shadow-md dark:border-zinc-800 dark:bg-[#171726] dark:hover:border-violet-500/40"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFEAFE] text-xl dark:bg-violet-500/20">
                        {agent.emoji || "🤖"}
                      </span>
                      <h3 className="mt-3.5 truncate text-base font-bold text-[#0F102B] dark:text-white">
                        {agent.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5D6075] dark:text-zinc-400">
                        {agent.tagline}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {agent.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full bg-[#F3F0FF] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#5B32F0] dark:bg-violet-500/15 dark:text-violet-300"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === "files" ? (
          <div className="relative z-10 flex-1 overflow-y-auto px-6 py-12">
            <div className="mx-auto max-w-3xl">
              <h1 className="text-2xl font-bold text-[#0F102B] dark:text-white">My Files</h1>
              <p className="mt-1 text-sm text-[#5D6075] dark:text-zinc-400">
                Select an assistant to view or upload PDFs, Word docs, and Markdown study notes.
              </p>

              <div className="mt-6 space-y-3">
                {agents.length === 0 ? (
                  <div className="rounded-2xl border border-[#EAE8F5] bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#171726]">
                    <NotesIcon className="mx-auto h-8 w-8 text-[#6D3DF6]" />
                    <p className="mt-3 text-sm font-semibold text-[#0F102B] dark:text-white">
                      Create an assistant first to upload study notes
                    </p>
                    <button
                      onClick={() => setActiveTab("home")}
                      className="mt-4 rounded-full bg-[#6D3DF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5A2BE0]"
                    >
                      Go to Home
                    </button>
                  </div>
                ) : (
                  agents.map((agent) => (
                    <button
                      key={agent.id}
                      onClick={() => setActiveId(agent.id)}
                      className="flex w-full items-center justify-between rounded-2xl border border-[#EAE8F5] bg-white px-5 py-4 text-left transition hover:border-[#C5B4FA] dark:border-zinc-800 dark:bg-[#171726]"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFEAFE] text-lg dark:bg-violet-500/20">
                          {agent.emoji || "🤖"}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-[#0F102B] dark:text-white">
                            {agent.name}
                          </span>
                          <span className="block truncate text-xs text-[#5D6075] dark:text-zinc-400">
                            Open workspace to manage uploaded notes
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-[#F3F0FF] px-3 py-1 text-xs font-semibold text-[#5B32F0] dark:bg-violet-500/20 dark:text-violet-300">
                        Open →
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <HomeHero busy={createBusy} error={createError} onCreate={handleCreate} />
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
