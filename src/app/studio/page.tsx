"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Agent,
  ChatMessage,
  PublicUser,
  SettingsTab,
  UploadRecord,
} from "@/lib/types";
import { ApiError, apiFetch } from "@/lib/client";
import { extractText } from "@/lib/extract";
import AgentSidebar, { type NavTab } from "@/components/AgentSidebar";
import AuthScreen from "@/components/AuthScreen";
import ChatPanel from "@/components/ChatPanel";
import ConfirmDialog from "@/components/ConfirmDialog";
import CreateAgentModal from "@/components/CreateAgentModal";
import Dashboard from "@/components/Dashboard";
import EditAgentModal from "@/components/EditAgentModal";
import FilesView from "@/components/FilesView";
import GuestBanner from "@/components/GuestBanner";
import HistoryView from "@/components/HistoryView";
import SettingsModal from "@/components/SettingsModal";
import TopBar from "@/components/TopBar";
import { LogoMark } from "@/components/Brand";

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function prefersDark(): boolean {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem("studio-theme");
  if (saved === "dark") return true;
  if (saved === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function Home() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [hasPersonalKey, setHasPersonalKey] = useState(() =>
    typeof window === "undefined"
      ? false
      : Boolean(localStorage.getItem("studio-key"))
  );
  const [darkMode, setDarkMode] = useState(prefersDark);
  const activeRequestRef = useRef(0);

  const [agents, setAgents] = useState<Agent[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploads, setUploads] = useState<UploadRecord[]>([]);
  const [allUploads, setAllUploads] = useState<UploadRecord[]>([]);

  const [loadingAgents, setLoadingAgents] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState("");

  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("account");

  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [savingAgent, setSavingAgent] = useState(false);
  const [editError, setEditError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Agent | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const refreshAgents = useCallback(async () => {
    setLoadingAgents(true);
    try {
      const data = await apiFetch<{ agents: Agent[] }>("/api/agents");
      setAgents(data.agents);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        setError(messageOf(err, "Could not load your agents."));
      }
    } finally {
      setLoadingAgents(false);
    }
  }, []);

  const refreshFiles = useCallback(async () => {
    setLoadingFiles(true);
    try {
      const data = await apiFetch<{ uploads: UploadRecord[] }>("/api/uploads");
      setAllUploads(data.uploads);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        setError(messageOf(err, "Could not load your files."));
      }
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<{ user: PublicUser; aiReady: boolean }>(
          "/api/auth/me"
        );
        if (cancelled) return;
        setUser(data.user);
        setAiReady(data.aiReady);
        await refreshAgents();
      } catch {
        if (!cancelled) {
          setUser(null);
          setLoadingAgents(false);
        }
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshAgents]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const resetWorkspace = useCallback(() => {
    activeRequestRef.current += 1;
    setUser(null);
    setAgents([]);
    setActiveId(null);
    setActiveTab("home");
    setMessages([]);
    setUploads([]);
    setAllUploads([]);
    setShowCreate(false);
    setShowSettings(false);
    setEditingAgent(null);
    setDeleteTarget(null);
    setError("");
    setLoadingAgents(false);
    setSending(false);
    setUploading(false);
  }, []);

  useEffect(() => {
    function onUnauthorized() {
      resetWorkspace();
    }
    window.addEventListener("wd:unauthorized", onUnauthorized);
    return () => window.removeEventListener("wd:unauthorized", onUnauthorized);
  }, [resetWorkspace]);

  const activeAgent = useMemo(
    () => agents.find((agent) => agent.id === activeId) ?? null,
    [agents, activeId]
  );

  async function selectAgent(id: string) {
    const requestId = activeRequestRef.current + 1;
    activeRequestRef.current = requestId;
    setActiveId(id);
    setMessages([]);
    setUploads([]);
    try {
      const [messageData, uploadData] = await Promise.all([
        apiFetch<{ messages: ChatMessage[] }>(`/api/agents/${id}/messages`),
        apiFetch<{ uploads: UploadRecord[] }>(`/api/agents/${id}/uploads`),
      ]);
      if (activeRequestRef.current !== requestId) return;
      setMessages(messageData.messages);
      setUploads(uploadData.uploads);
    } catch (err) {
      if (activeRequestRef.current !== requestId) return;
      if (!(err instanceof ApiError && err.status === 401)) {
        setError(messageOf(err, "Could not load this agent."));
      }
    }
  }

  function navigate(tab: NavTab) {
    activeRequestRef.current += 1;
    setActiveId(null);
    setActiveTab(tab);
    setMessages([]);
    setUploads([]);
    if (tab === "files") void refreshFiles();
  }

  function clearActive() {
    activeRequestRef.current += 1;
    setActiveId(null);
    setMessages([]);
    setUploads([]);
  }

  function applyTheme(dark: boolean) {
    setDarkMode(dark);
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("studio-theme", dark ? "dark" : "light");
  }

  function handleAuthenticated(nextUser: PublicUser, nextAiReady: boolean) {
    setUser(nextUser);
    setAiReady(nextAiReady);
    setActiveTab("home");
    setActiveId(null);
    setAuthChecked(true);
    void refreshAgents();
  }

  async function handleLogout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The local session is cleared either way.
    }
    localStorage.removeItem("studio-key");
    setHasPersonalKey(false);
    resetWorkspace();
  }

  function handleAccountDeleted() {
    localStorage.removeItem("studio-key");
    setHasPersonalKey(false);
    resetWorkspace();
  }

  function openSettings(tab?: SettingsTab) {
    setSettingsTab(tab ?? "account");
    setShowSettings(true);
  }

  function openEdit(agent: Agent) {
    setEditError("");
    setEditingAgent(agent);
  }

  function requestDelete(agent: Agent) {
    setEditError("");
    setEditingAgent(null);
    setDeleteError("");
    setDeleteTarget(agent);
  }

  async function handleCreate(description: string) {
    if (!description.trim() || createBusy) return;
    setCreateBusy(true);
    setCreateError("");
    setError("");
    try {
      const data = await apiFetch<{ agent: Agent }>("/api/agents", {
        method: "POST",
        body: JSON.stringify({ description }),
      });
      setAgents((current) => [data.agent, ...current]);
      clearActive();
      setActiveId(data.agent.id);
      setActiveTab("home");
      setShowCreate(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setShowCreate(false);
        openSettings("ai");
      }
      setCreateError(messageOf(err, "Could not create the agent."));
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleSaveAgent(
    id: string,
    patch: {
      name: string;
      emoji: string;
      tagline: string;
      instructions: string;
      skills: Agent["skills"];
    }
  ) {
    setSavingAgent(true);
    setEditError("");
    try {
      const data = await apiFetch<{ agent: Agent }>(`/api/agents/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setAgents((current) =>
        current.map((agent) => (agent.id === id ? data.agent : agent))
      );
      setEditingAgent(null);
    } catch (err) {
      setEditError(messageOf(err, "Could not save the agent."));
    } finally {
      setSavingAgent(false);
    }
  }

  async function confirmDeleteAgent() {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await apiFetch(`/api/agents/${deleteTarget.id}`, { method: "DELETE" });
      setAgents((current) =>
        current.filter((agent) => agent.id !== deleteTarget.id)
      );
      if (activeId === deleteTarget.id) {
        clearActive();
        setActiveTab("home");
      }
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(messageOf(err, "Could not delete the agent."));
    } finally {
      setDeleteBusy(false);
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
      }>(`/api/agents/${activeAgent.id}/chat`, {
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
      setError(messageOf(err, "The agent failed to respond."));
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
        { method: "POST", body: JSON.stringify({ filename: file.name, text }) }
      );
      setUploads((current) => [data.upload, ...current]);
      void refreshFiles();
    } catch (err) {
      setError(messageOf(err, "Could not read that file."));
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteUpload(upload: UploadRecord) {
    await apiFetch(`/api/uploads/${upload.id}`, { method: "DELETE" });
    setAllUploads((current) => current.filter((item) => item.id !== upload.id));
    setUploads((current) => current.filter((item) => item.id !== upload.id));
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper">
        <div className="animate-fade-in text-center">
          <LogoMark className="mx-auto h-12 w-12 animate-pulse" />
          <p className="mt-4 text-xs font-medium text-muted">
            Opening your studio…
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const section =
    activeTab === "home" ? "Home" : activeTab === "history" ? "My agents" : "Files";

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <AgentSidebar
        user={user}
        agents={agents}
        activeId={activeId}
        activeTab={activeTab}
        loading={loadingAgents}
        aiReady={aiReady}
        hasPersonalKey={hasPersonalKey}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onNavigate={navigate}
        onSelectAgent={(id) => void selectAgent(id)}
        onEditAgent={openEdit}
        onCreate={() => {
          setCreateError("");
          setShowCreate(true);
        }}
        onSettings={openSettings}
        onLogout={() => void handleLogout()}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          section={activeAgent ? "Agent" : section}
          detail={activeAgent?.name}
          aiReady={aiReady}
          hasPersonalKey={hasPersonalKey}
          darkMode={darkMode}
          onOpenMobile={() => setMobileOpen(true)}
          onToggleTheme={() => applyTheme(!darkMode)}
        />

        {user?.guest && <GuestBanner user={user} />}

        {error && (
          <div className="flex items-center justify-between gap-3 border-b border-danger/20 bg-danger/8 px-4 py-2 text-xs text-danger sm:px-6">
            <span className="min-w-0 truncate">{error}</span>
            <div className="flex shrink-0 items-center gap-3">
              {(error.toLowerCase().includes("ai") ||
                error.toLowerCase().includes("key") ||
                error.toLowerCase().includes("gemini")) && (
                <button
                  onClick={() => openSettings("ai")}
                  className="font-semibold hover:underline"
                >
                  AI settings
                </button>
              )}
              <button
                onClick={() => setError("")}
                className="font-semibold hover:underline"
              >
                Dismiss
              </button>
            </div>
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
            onEdit={() => openEdit(activeAgent)}
            onDelete={() => requestDelete(activeAgent)}
          />
        ) : activeTab === "history" ? (
          <HistoryView
            agents={agents}
            onCreate={() => {
              setCreateError("");
              setShowCreate(true);
            }}
            onOpen={(id) => void selectAgent(id)}
            onEdit={openEdit}
            onDelete={requestDelete}
          />
        ) : activeTab === "files" ? (
          <FilesView
            agents={agents}
            uploads={allUploads}
            loading={loadingFiles}
            onOpenAgent={(id) => void selectAgent(id)}
            onCreate={() => {
              setCreateError("");
              setShowCreate(true);
            }}
            onDeleteUpload={handleDeleteUpload}
          />
        ) : (
          <Dashboard
            user={user}
            agents={agents}
            busy={createBusy}
            error={createError}
            onCreate={handleCreate}
            onOpenAgent={(id) => void selectAgent(id)}
            onEditAgent={openEdit}
            onViewAllAgents={() => {
              clearActive();
              setActiveTab("history");
            }}
          />
        )}
      </main>

      <CreateAgentModal
        open={showCreate}
        busy={createBusy}
        error={createError}
        onClose={() => setShowCreate(false)}
        onCreate={handleCreate}
      />

      {editingAgent && (
        <EditAgentModal
          agent={editingAgent}
          busy={savingAgent}
          error={editError}
          onClose={() => setEditingAgent(null)}
          onSave={handleSaveAgent}
          onDelete={requestDelete}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete “${deleteTarget?.name ?? "this agent"}”?`}
        description="This permanently removes the agent, its chats, and uploaded notes. This cannot be undone."
        confirmLabel="Delete agent"
        busy={deleteBusy}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteAgent()}
      />

      {showSettings && (
        <SettingsModal
          initialTab={settingsTab}
          user={user}
          aiReady={aiReady}
          hasPersonalKey={hasPersonalKey}
          darkMode={darkMode}
          agentCount={agents.length}
          onClose={() => setShowSettings(false)}
          onUserUpdate={setUser}
          onPersonalKeyChange={(key) => setHasPersonalKey(Boolean(key))}
          onThemeChange={applyTheme}
          onLogout={() => void handleLogout()}
          onAccountDeleted={handleAccountDeleted}
        />
      )}
    </div>
  );
}
