"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Agent,
  ChatMessage,
  PublicUser,
  SettingsTab,
  Skill,
  UploadRecord,
} from "@/lib/types";
import type {
  CreditBalanceResponse,
  CreditOutcome,
} from "@/lib/credit-types";
import { ApiError, apiFetch } from "@/lib/client";
import { applyCreditOutcomeBalance } from "@/lib/credit-outcomes";
import { extractText } from "@/lib/extract";
import { useGuestWorkspace, type GuestWorkspace } from "@/lib/workspace/guest-store";
import AgentSidebar, { type NavTab } from "@/components/AgentSidebar";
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
import { CreditDetailsModal } from "@/components/CreditBalanceDisplay";
import CreditTaskNotice from "@/components/CreditTaskNotice";
import { LogoMark } from "@/components/Brand";

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

async function loadCreditBalance(agentId?: string): Promise<CreditBalanceResponse> {
  const query = agentId ? `?agentId=${encodeURIComponent(agentId)}` : "";
  return apiFetch<CreditBalanceResponse>(`/api/credits/balance${query}`, {
    cache: "no-store",
  });
}

async function loadGuestCreditBalance(skillsParam?: string): Promise<CreditBalanceResponse> {
  const query = skillsParam ? `?skills=${encodeURIComponent(skillsParam)}` : "";
  return apiFetch<CreditBalanceResponse>(`/api/guest/credits${query}`, {
    cache: "no-store",
  });
}

async function createGuestSession(): Promise<void> {
  const res = await fetch("/api/guest/session", {
    method: "POST",
    credentials: "same-origin",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? "Could not start a guest session.");
  }
}

function prefersDark(): boolean {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem("studio-theme");
  if (saved === "dark") return true;
  if (saved === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function Home() {
  // Auth state
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [darkMode, setDarkMode] = useState(prefersDark);
  const activeRequestRef = useRef(0);
  const [creditBalance, setCreditBalance] = useState<CreditBalanceResponse | null>(
    null
  );
  const [creditOutcome, setCreditOutcome] = useState<CreditOutcome | null>(null);

  // Guest state
  const [guestCredits, setGuestCredits] = useState<number | null>(null);
  const [guestCreditsLoading, setGuestCreditsLoading] = useState(false);
  const [guestSessionExpired, setGuestSessionExpired] = useState(false);
  const [showSignUpPrompt, setShowSignUpPrompt] = useState(false);
  const [requiredCredits, setRequiredCredits] = useState<number | null>(null);

  // Guest workspace (in-memory, cleared on refresh)
  const guestWorkspace = useGuestWorkspace();
  const resetGuestWorkspace = guestWorkspace.reset;

  // Server-side agents (for authenticated users)
  const [agents, setAgents] = useState<Agent[]>([]);

  // Shared UI state (works for both auth and guest)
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
  const [showAuth, setShowAuth] = useState(false);

  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [savingAgent, setSavingAgent] = useState(false);
  const [editError, setEditError] = useState("");

  // Fallback guest user for components that require PublicUser
  const guestUser = useMemo<PublicUser>(() => ({
    id: "guest",
    name: "Guest",
    email: "guest@local",
    createdAt: 0,
    guest: true,
  }), []);

  const [deleteTarget, setDeleteTarget] = useState<Agent | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Migration state
  const [migrating, setMigrating] = useState(false);
  const [migrationError, setMigrationError] = useState("");
  // Ensures a leftover guest workspace is migrated at most once per mount.
  const workspaceMigrationRef = useRef(false);

  // Determine which data source to use
  // user === null means unauthenticated (guest mode)
  // user !== null means authenticated
  const isGuest = user === null;
  // When guest, use guest workspace agents; when auth, use server agents
  const effectiveAgents = isGuest ? guestWorkspace.workspace.agents : agents;

  const refreshAgents = useCallback(async () => {
    if (isGuest) return; // Guest agents are in memory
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
  }, [isGuest]);

  const refreshFiles = useCallback(async () => {
    if (isGuest) return; // Guest uploads are in memory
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
  }, [isGuest]);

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
        if (!data.user?.guest) {
          await refreshAgents();
        }
      } catch {
        if (!cancelled) {
          // Not authenticated - will use guest workspace
          setUser(null);
          setLoadingAgents(false);
        }
      } finally {
        if (!cancelled) {
          setAuthChecked(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshAgents]);

  useEffect(() => {
    // AI is included for everyone, including guests. Fetch its status even when
    // there is no session so the UI never asks guests for a key.
    try {
      localStorage.removeItem("studio-key");
    } catch {
      // Storage can be unavailable in private browsing; nothing to clean up.
    }

    let cancelled = false;
    apiFetch<{ aiReady: boolean }>("/api/ai/status", { cache: "no-store" })
      .then((data) => {
        if (!cancelled) setAiReady(data.aiReady);
      })
      .catch(() => {
        // Authenticated sessions still receive aiReady from /api/auth/me.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const refreshCredits = useCallback(
    async (agentId?: string, skills?: readonly Skill[]) => {
      try {
        // Anonymous guests (user === null) hold a persistent guest session in
        // a cookie, so their balance comes from the guest endpoint too. The
        // initial-load effect creates that session; post-work refreshes must
        // not skip guests or the navbar pill stays at the starting balance.
        if (!user || user.guest) {
          const data = await loadGuestCreditBalance(
            skills && skills.length > 0 ? skills.join(",") : undefined
          );
          setGuestCredits(data.credits);
          setCreditBalance(data);
          setGuestSessionExpired(false);
        } else {
          const data = await loadCreditBalance(agentId);
          setCreditBalance(data);
        }
      } catch {
        // Keep the last backend-confirmed balance during a transient failure.
      }
    },
    [user]
  );

  // Immediately reflect the server-reported balance carried by a work
  // response so the navbar pill (and dashboard card) update as soon as a task
  // finishes, even before/if the follow-up balance refetch lands.
  const applyCreditOutcome = useCallback(
    (outcome: CreditOutcome | null | undefined) => {
      if (!outcome || outcome.balanceAfter === null || outcome.balanceAfter === undefined) return;
      const balanceAfter = outcome.balanceAfter;
      setCreditBalance((current) => applyCreditOutcomeBalance(current, outcome));
      if (!user || user.guest) setGuestCredits(balanceAfter);
    },
    [user]
  );

  useEffect(() => {
    if (!user || user.guest) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await loadCreditBalance(activeId ?? undefined);
        if (!cancelled) setCreditBalance(data);
      } catch {
        // Keep the last backend-confirmed balance during a transient failure.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, user]);

  useEffect(() => {
    if (!isGuest) return;
    let cancelled = false;
    let mounted = true;
    (async () => {
      try {
        setGuestCreditsLoading(true);
        setGuestSessionExpired(false);
        // Ensure a persistent guest session exists before reading credits.
        try {
          await loadGuestCreditBalance();
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            // Session missing or expired. Create a fresh one, then reload.
            await createGuestSession();
          } else {
            throw err;
          }
        }
        const data = await loadGuestCreditBalance();
        if (!cancelled && mounted) {
          setGuestCredits(data.credits);
          setCreditBalance(data);
          setGuestSessionExpired(false);
        }
      } catch (err) {
        if (!cancelled && mounted) {
          if (err instanceof ApiError && err.status === 401) {
            setGuestSessionExpired(true);
            setGuestCredits(null);
          } else {
            setGuestCredits(null);
          }
        }
      } finally {
        if (!cancelled && mounted) {
          setGuestCreditsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      mounted = false;
    };
  }, [isGuest]);

  const closeAuth = useCallback(() => {
    setShowAuth(false);
    setShowSignUpPrompt(false);
    setRequiredCredits(null);
  }, []);

  const [showCreditsModal, setShowCreditsModal] = useState(false);

  const handleOpenCredits = useCallback(() => {
    setShowCreditsModal(true);
    const skills = effectiveAgents.find((agent) => agent.id === activeId)?.skills;
    void refreshCredits(activeId ?? undefined, skills);
  }, [activeId, effectiveAgents, refreshCredits]);

  const resetWorkspace = useCallback(() => {
    activeRequestRef.current += 1;
    workspaceMigrationRef.current = false;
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
    setCreditBalance(null);
    setCreditOutcome(null);
    setGuestCredits(null);
    setGuestCreditsLoading(false);
    setGuestSessionExpired(false);
    setShowSignUpPrompt(false);
    setRequiredCredits(null);
    setShowAuth(false);
    setAuthChecked(true);
    setMigrating(false);
    setMigrationError("");
    setShowCreditsModal(false);
    setLoadingAgents(false);
    setSending(false);
    setUploading(false);
    resetGuestWorkspace();
  }, [resetGuestWorkspace]);

  useEffect(() => {
    function onUnauthorized() {
      resetWorkspace();
    }
    window.addEventListener("wd:unauthorized", onUnauthorized);
    return () => window.removeEventListener("wd:unauthorized", onUnauthorized);
  }, [resetWorkspace]);

  const activeAgent = useMemo(
    () => effectiveAgents.find((agent) => agent.id === activeId) ?? null,
    [effectiveAgents, activeId]
  );

  async function selectAgent(id: string) {
    const requestId = activeRequestRef.current + 1;
    activeRequestRef.current = requestId;
    setActiveId(id);
    setCreditOutcome(null);

    if (isGuest) {
      // Guest: load from memory
      const agentMessages = guestWorkspace.workspace.messages[id] ?? [];
      const agentUploads = guestWorkspace.workspace.uploads[id] ?? [];
      if (activeRequestRef.current !== requestId) return;
      setMessages(agentMessages);
      setUploads(agentUploads);
      // Refresh guest credits with task cost estimates for this agent's skills.
      const skills = effectiveAgents.find((a) => a.id === id)?.skills ?? [];
      void refreshCredits(id, skills);
      return;
    }

    // Authenticated: load from server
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
    setCreditOutcome(null);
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

  const reloadRegisteredData = useCallback(async () => {
    try {
      const data = await apiFetch<{ agents: Agent[] }>("/api/agents");
      setAgents(data.agents);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        setError(messageOf(err, "Could not load your agents."));
      }
    }
    try {
      setCreditBalance(await loadCreditBalance());
    } catch {
      // Keep the signup response's user.credits as a fallback.
    }
  }, []);

  const migrateWorkspaceData = useCallback(
    async (guestWorkspaceData: GuestWorkspace) => {
      if (guestWorkspaceData.agents.length === 0) return;
      setMigrating(true);
      setMigrationError("");
      try {
        const response = await fetch("/api/auth/migrate", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            agents: guestWorkspaceData.agents,
            messages: guestWorkspaceData.messages,
            uploads: guestWorkspaceData.uploads,
          }),
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new ApiError(data.error ?? "Migration failed.", response.status);
        }

        // Migration is idempotent, so clearing the local copy only after a
        // successful response never loses guest work.
        resetGuestWorkspace();
      } catch (err) {
        setMigrationError(
          err instanceof Error
            ? err.message
            : "Migration failed. Your guest work is preserved."
        );
      } finally {
        setMigrating(false);
      }
    },
    [resetGuestWorkspace]
  );

  async function handleAuthenticated(nextUser: PublicUser, nextAiReady: boolean, guestWorkspaceData?: GuestWorkspace) {
    setUser(nextUser);
    setAiReady(nextAiReady);
    setActiveTab("home");
    setActiveId(null);
    setCreditOutcome(null);
    setAuthChecked(true);
    setShowSignUpPrompt(false);
    // The guest identity and its balance are gone after conversion. Never let
    // the UI keep showing the old guest credit pill while the registered
    // balance loads.
    setGuestCredits(null);
    setGuestCreditsLoading(false);
    setGuestSessionExpired(false);
    setCreditBalance(null);

    // If we have guest workspace data, migrate it to the authenticated account.
    if (guestWorkspaceData && guestWorkspaceData.agents.length > 0) {
      workspaceMigrationRef.current = true;
      await migrateWorkspaceData(guestWorkspaceData);
    }

    if (!nextUser.guest) {
      // Reload both lists from the registered account after conversion so the
      // Studio shows the server-owned agents and the final 7,500 balance,
      // including after an interrupted migration retry.
      await reloadRegisteredData();
    }
  }

  // If a guest signed up outside the studio (for example through the dedicated
  // sign-in page), the server already converted the account but the browser
  // still holds the guest workspace. Finish that migration on the next studio
  // load. The migration is idempotent, so an interrupted earlier attempt is
  // safe to retry.
  useEffect(() => {
    if (!authChecked || !user || user.guest) return;
    if (workspaceMigrationRef.current) return;
    const pending = guestWorkspace.workspace;
    if (pending.agents.length === 0) return;
    workspaceMigrationRef.current = true;
    void (async () => {
      await migrateWorkspaceData(pending);
      await reloadRegisteredData();
    })();
  }, [
    authChecked,
    user,
    guestWorkspace.workspace,
    migrateWorkspaceData,
    reloadRegisteredData,
  ]);

  async function handleLogout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The local session is cleared either way.
    }
    resetWorkspace();
  }

  function handleAccountDeleted() {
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
    setCreditOutcome(null);
    setError("");
    try {
      if (isGuest) {
        // Guest: create agent in memory via guest API
        const response = await fetch("/api/guest/design", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ description }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new ApiError(data.error ?? "Could not create the agent.", response.status, {
            code: data.code,
            credit: data.credit,
          });
        }
        const data = await response.json();
        const guestAgent = data.agent;
        guestWorkspace.addAgent(guestAgent);
        if (data.credit) {
          applyCreditOutcome(data.credit);
          setCreditOutcome(data.credit);
        }
        clearActive();
        setActiveId(guestAgent.id);
        setActiveTab("home");
        await refreshCredits(undefined, guestAgent.skills);
      } else {
        // Authenticated: create agent on server (creation is free; the API
        // returns only the agent, so refresh the balance explicitly rather
        // than relying on the active-agent effect).
        const data = await apiFetch<{ agent: Agent }>(
          "/api/agents",
          {
            method: "POST",
            body: JSON.stringify({ description }),
          }
        );
        setAgents((current) => [data.agent, ...current]);
        await refreshCredits(data.agent.id);
        clearActive();
        setActiveId(data.agent.id);
        setActiveTab("home");
      }
      setShowCreate(false);
    } catch (err) {
      if (err instanceof ApiError && err.credit) {
        applyCreditOutcome(err.credit);
        setCreditOutcome(err.credit);
        setCreateError(err.credit.message);
      } else {
        setCreateError(messageOf(err, "Could not create the agent."));
      }
      await refreshCredits(
        undefined,
        !user || user.guest ? activeAgent?.skills : undefined
      );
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
      if (isGuest) {
        // Guest: update in memory
        guestWorkspace.updateAgent(id, patch);
        setEditingAgent(null);
      } else {
        // Authenticated: update on server
        const data = await apiFetch<{ agent: Agent }>(`/api/agents/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        setAgents((current) =>
          current.map((agent) => (agent.id === id ? data.agent : agent))
        );
        await refreshCredits(id);
        setEditingAgent(null);
      }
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
      if (isGuest) {
        // Guest: delete from memory
        guestWorkspace.deleteAgent(deleteTarget.id);
        if (activeId === deleteTarget.id) {
          clearActive();
          setActiveTab("home");
        }
        setDeleteTarget(null);
      } else {
        // Authenticated: delete on server
        await apiFetch(`/api/agents/${deleteTarget.id}`, { method: "DELETE" });
        setAgents((current) =>
          current.filter((agent) => agent.id !== deleteTarget.id)
        );
        if (activeId === deleteTarget.id) {
          clearActive();
          setActiveTab("home");
        }
        setDeleteTarget(null);
      }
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
    setCreditOutcome(null);
    setError("");
    try {
      if (isGuest) {
        // Guest: use guest chat API
        const history = messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const response = await fetch(`/api/guest/chat/${activeAgent.id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            agent: activeAgent,
            history,
            uploads: uploads.map((u) => ({ filename: u.filename, content: u.content })),
            message: text,
          }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          if (response.status === 402 && data.code === "INSUFFICIENT_CREDITS") {
            // Sync the pill with the server's true remaining balance so the
            // warning and the navbar agree.
            applyCreditOutcome(data.credit);
            setShowSignUpPrompt(true);
            setShowAuth(true);
            setRequiredCredits(data.credit?.requiredCredits ?? null);
            setError(data.error ?? "Not enough credits to complete this task.");
            return;
          }
          throw new ApiError(data.error ?? "The agent failed to respond.", response.status, {
            code: data.code,
            credit: data.credit,
          });
        }
        const data = await response.json();

        // Replace optimistic with actual messages
        setMessages(data.messages);

        // Update guest workspace
        guestWorkspace.setMessages(activeAgent.id, data.messages);

        // Reflect the charged balance immediately, then refetch the full
        // guest balance (estimates included) after every successful AI task.
        applyCreditOutcome(data.credit);
        setCreditOutcome(data.credit ?? null);
        await refreshCredits(undefined, activeAgent.skills);
      } else {
        // Authenticated: use server chat API
        const data = await apiFetch<{
          reply: string;
          artifacts: ChatMessage["artifacts"];
          credit: CreditOutcome;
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
        applyCreditOutcome(data.credit);
        setCreditOutcome(data.credit);
        await refreshCredits(activeAgent.id);
      }
    } catch (err) {
      if (err instanceof ApiError && err.credit) {
        applyCreditOutcome(err.credit);
        setCreditOutcome(err.credit);
        setError("");
      } else {
        setError(messageOf(err, "The agent failed to respond."));
      }
      await refreshCredits(activeAgent.id, activeAgent.skills);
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
      if (isGuest) {
        // Guest: store upload in memory
        const uploadRecord: UploadRecord = {
          id: crypto.randomUUID(),
          filename: file.name,
          createdAt: Date.now(),
          charCount: text.length,
          agentId: activeAgent.id,
          agentName: activeAgent.name,
          agentEmoji: activeAgent.emoji,
          content: text,
        };
        guestWorkspace.addUpload(activeAgent.id, uploadRecord);
        setUploads((current) => [uploadRecord, ...current]);
      } else {
        // Authenticated: upload to server
        const data = await apiFetch<{ upload: UploadRecord }>(
          `/api/agents/${activeAgent.id}/uploads`,
          { method: "POST", body: JSON.stringify({ filename: file.name, text }) }
        );
        setUploads((current) => [data.upload, ...current]);
        void refreshFiles();
      }
    } catch (err) {
      setError(messageOf(err, "Could not read that file."));
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteUpload(upload: UploadRecord) {
    if (isGuest) {
      // Guest: remove from memory (filter it out)
      setUploads((current) => current.filter((item) => item.id !== upload.id));
      setAllUploads((current) => current.filter((item) => item.id !== upload.id));
    } else {
      await apiFetch(`/api/uploads/${upload.id}`, { method: "DELETE" });
      setAllUploads((current) => current.filter((item) => item.id !== upload.id));
      setUploads((current) => current.filter((item) => item.id !== upload.id));
    }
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

  const section =
    activeTab === "home" ? "Home" : activeTab === "history" ? "My agents" : "Files";

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <AgentSidebar
        user={user ?? guestUser}
        agents={effectiveAgents}
        activeId={activeId}
        activeTab={activeTab}
        loading={loadingAgents}
        aiReady={aiReady}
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
          darkMode={darkMode}
          onOpenMobile={() => setMobileOpen(true)}
          onToggleTheme={() => applyTheme(!darkMode)}
          user={user}
          onSaveStudio={() => setShowAuth(true)}
          credits={creditBalance?.credits ?? null}
          onOpenCredits={handleOpenCredits}
          guestCredits={guestCredits}
          guestCreditsLoading={guestCreditsLoading}
          guestSessionExpired={guestSessionExpired}
        />

        {creditOutcome && (
          <div className="border-b border-line bg-surface px-4 py-2.5 sm:px-6">
            <CreditTaskNotice outcome={creditOutcome} />
          </div>
        )}

        {user === null && (
          <GuestBanner
            user={{ guest: true }}
            currentCredits={guestCredits}
            requiredCredits={showSignUpPrompt ? requiredCredits : null}
            onSignUp={handleAuthenticated}
            guestWorkspace={guestWorkspace.workspace}
            showAuth={showAuth}
            setShowAuth={(value) => {
              if (value) setShowAuth(true);
              else closeAuth();
            }}
          />
        )}

        {error && (
          <div className="flex items-center justify-between gap-3 border-b border-danger/20 bg-danger/8 px-4 py-2 text-xs text-danger sm:px-6">
            <span className="min-w-0 truncate">{error}</span>
            <button
              onClick={() => setError("")}
              className="shrink-0 font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {migrating && (
          <div className="flex items-center justify-center gap-3 border-b border-primary/20 bg-primary/8 px-4 py-2 text-xs text-primary sm:px-6">
            <span className="inline-flex items-center gap-1.5">
              <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>
              Saving your studio to your new account…
            </span>
          </div>
        )}

        {migrationError && (
          <div className="flex items-center justify-between gap-3 border-b border-danger/20 bg-danger/8 px-4 py-2 text-xs text-danger sm:px-6">
            <span className="min-w-0 truncate">{migrationError}</span>
            <div className="flex shrink-0 items-center gap-3">
              <button
                onClick={() => {
                  setMigrationError("");
                  handleAuthenticated(user!, aiReady, guestWorkspace.workspace);
                }}
                className="font-semibold hover:underline"
              >
                Retry
              </button>
              <button
                onClick={() => setMigrationError("")}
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
            creditEstimate={
              creditBalance?.activeAgent?.agentId === activeAgent.id
                ? creditBalance.activeAgent
                : null
            }
            onSend={handleSend}
            onUpload={handleUpload}
            onEdit={() => openEdit(activeAgent)}
            onDelete={() => requestDelete(activeAgent)}
          />
        ) : activeTab === "history" ? (
          <HistoryView
            agents={effectiveAgents}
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
            agents={effectiveAgents}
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
            user={user ?? guestUser}
            agents={effectiveAgents}
            busy={createBusy}
            error={createError}
            creditBalance={creditBalance}
            onOpenCredits={handleOpenCredits}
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
        creditEstimate={creditBalance?.agentCreationCost ?? null}
        availableCredits={creditBalance?.credits ?? null}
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
          user={user ?? guestUser}
          aiReady={aiReady}
          darkMode={darkMode}
          agentCount={effectiveAgents.length}
          onClose={() => setShowSettings(false)}
          onUserUpdate={setUser}
          onThemeChange={applyTheme}
          onLogout={() => void handleLogout()}
          onAccountDeleted={handleAccountDeleted}
        />
      )}

      {!isGuest && creditBalance && (
        <CreditDetailsModal
          open={showCreditsModal}
          onClose={() => setShowCreditsModal(false)}
          balance={creditBalance}
        />
      )}
    </div>
  );
}