"use client";

import { useEffect, useRef, useState } from "react";
import type { Agent, PublicUser, SettingsTab } from "@/lib/types";
import { SKILL_META } from "@/lib/types";
import Brand from "./Brand";
import {
  ChevronDownIcon,
  ClockIcon,
  FolderIcon,
  HomeIcon,
  LogOutIcon,
  PencilIcon,
  PlusIcon,
  SettingsIcon,
  SparkleIcon,
  UserIcon,
  PaletteIcon,
} from "./Icons";

export type NavTab = "home" | "history" | "files";

interface Props {
  user: PublicUser;
  agents: Agent[];
  activeId: string | null;
  activeTab: NavTab;
  loading: boolean;
  aiReady: boolean;
  hasPersonalKey: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (tab: NavTab) => void;
  onSelectAgent: (id: string) => void;
  onEditAgent: (agent: Agent) => void;
  onCreate: () => void;
  onSettings: (tab?: SettingsTab) => void;
  onLogout: () => void;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function AgentSidebar({
  user,
  agents,
  activeId,
  activeTab,
  loading,
  aiReady,
  hasPersonalKey,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectAgent,
  onEditAgent,
  onCreate,
  onSettings,
  onLogout,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const guest = Boolean(user.guest);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  const navItems: { id: NavTab; label: string; icon: typeof HomeIcon; badge?: number }[] = [
    { id: "home", label: "Home", icon: HomeIcon },
    { id: "history", label: "My agents", icon: ClockIcon, badge: agents.length || undefined },
    { id: "files", label: "Files", icon: FolderIcon },
  ];

  function openSettings(tab?: SettingsTab) {
    setMenuOpen(false);
    onSettings(tab);
    onCloseMobile();
  }

  const content = (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex items-center justify-between px-5 pt-6 pb-5">
        <button
          onClick={() => {
            onNavigate("home");
            onCloseMobile();
          }}
          className="rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
        >
          <Brand />
        </button>
        <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
          Beta
        </span>
      </div>

      <div className="px-3">
        <button
          onClick={() => {
            onCreate();
            onCloseMobile();
          }}
          className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(91,75,255,0.8)] transition hover:bg-primary-strong"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/15">
            <PlusIcon className="h-3.5 w-3.5" />
          </span>
          New agent
        </button>
      </div>

      <nav className="mt-5 space-y-0.5 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !activeId;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                isActive
                  ? "bg-primary-soft font-semibold text-primary"
                  : "font-medium text-muted hover:bg-surface-soft hover:text-ink"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isActive
                      ? "bg-primary/12 text-primary"
                      : "bg-surface-soft text-muted"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <div className="flex items-center justify-between px-3 pb-2">
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
            Your agents
          </p>
          {agents.length > 0 && (
            <span className="text-[11px] font-medium text-muted">{agents.length}</span>
          )}
        </div>

        {loading ? (
          <div className="space-y-1 px-1">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-11 animate-pulse rounded-xl bg-surface-soft"
              />
            ))}
          </div>
        ) : agents.length === 0 ? (
          <div className="mx-1 rounded-xl border border-dashed border-line bg-paper px-3.5 py-4">
            <p className="text-xs font-semibold text-ink">No agents yet</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Describe what you need and Writedown builds the agent for you.
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {agents.map((agent) => {
              const selected = agent.id === activeId;
              const primarySkill = agent.skills[0];
              return (
                <div key={agent.id} className="group relative">
                  <button
                    onClick={() => {
                      onSelectAgent(agent.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl py-2 pr-9 pl-2.5 text-left transition ${
                      selected
                        ? "bg-primary-soft text-primary"
                        : "text-muted hover:bg-surface-soft hover:text-ink"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base ${
                        selected ? "bg-surface" : "bg-paper"
                      }`}
                    >
                      {agent.emoji || "🤖"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[13px] ${
                          selected ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {agent.name}
                      </span>
                      {primarySkill && (
                        <span className="block truncate text-[10px] text-muted">
                          {SKILL_META[primarySkill]?.short ?? "Chat"}
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      onEditAgent(agent);
                      onCloseMobile();
                    }}
                    aria-label={`Edit ${agent.name}`}
                    title="Edit agent"
                    className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted opacity-0 transition group-hover:opacity-100 hover:bg-surface hover:text-ink focus-visible:opacity-100"
                  >
                    <PencilIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-3 px-3 pb-3">
        <div className="rounded-2xl border border-line bg-paper p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-lime text-[#101018]">
                <SparkleIcon className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-bold text-ink">Writedown AI</span>
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                aiReady || hasPersonalKey ? "bg-success" : "bg-amber-400"
              }`}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {aiReady
              ? "Included with your account. No API key needed."
              : hasPersonalKey
                ? "Using your personal Gemini key."
                : "Add a Gemini key in settings to start creating."}
          </p>
          {!aiReady && (
            <button
              onClick={() => openSettings("ai")}
              className="mt-2.5 text-[11px] font-semibold text-primary hover:text-primary-strong"
            >
              Open AI settings →
            </button>
          )}
        </div>

        <div ref={menuRef} className="relative">
          {menuOpen && (
            <div className="animate-pop-in absolute bottom-full left-0 z-50 mb-2 w-full overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-[0_24px_60px_-20px_rgba(16,16,24,0.35)]">
              <div className="border-b border-line px-3 py-2.5">
                <p className="truncate text-xs font-bold text-ink">{user.name}</p>
                <p className="truncate text-[11px] text-muted">
                  {guest ? "This device" : user.email}
                </p>
              </div>
              {!guest && (
                <button
                  onClick={() => openSettings("account")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink transition hover:bg-surface-soft"
                >
                  <UserIcon className="h-4 w-4 text-muted" />
                  Account settings
                </button>
              )}
              <button
                onClick={() => openSettings("appearance")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink transition hover:bg-surface-soft"
              >
                <PaletteIcon className="h-4 w-4 text-muted" />
                Appearance
              </button>
              <button
                onClick={() => openSettings("ai")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink transition hover:bg-surface-soft"
              >
                <SettingsIcon className="h-4 w-4 text-muted" />
                AI & keys
              </button>
              {!guest && (
                <>
                  <div className="my-1 h-px bg-line" />
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                      onCloseMobile();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-danger transition hover:bg-danger/8"
                  >
                    <LogOutIcon className="h-4 w-4" />
                    Log out
                  </button>
                </>
              )}
            </div>
          )}

          <button
            onClick={() => setMenuOpen((value) => !value)}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-surface px-2.5 py-2 text-left transition hover:bg-surface-soft"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                {initials(user.name) || "W"}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-ink">
                  {user.name}
                </span>
                <span className="block truncate text-[10px] text-muted">
                  {guest ? "This device only" : user.email}
                </span>
              </span>
            </span>
            <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full md:block">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="animate-pop-in relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
