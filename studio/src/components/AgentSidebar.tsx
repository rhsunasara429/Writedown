"use client";

import type { Agent } from "@/lib/types";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ClockIcon,
  FolderIcon,
  GraduationCapIcon,
  HomeIcon,
  SettingsIcon,
  SparkleIcon,
} from "./Icons";

export type NavTab = "home" | "history" | "files";

interface Props {
  agents: Agent[];
  activeId: string | null;
  activeTab: NavTab;
  loading: boolean;
  hasKey: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (tab: NavTab) => void;
  onSelectAgent: (id: string) => void;
  onCreate: () => void;
  onSettings: () => void;
}

export default function AgentSidebar({
  agents,
  activeId,
  activeTab,
  loading,
  hasKey,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectAgent,
  onCreate,
  onSettings,
}: Props) {
  const navItems: { id: NavTab; label: string; icon: typeof HomeIcon; badge?: number }[] = [
    { id: "home", label: "Home", icon: HomeIcon },
    { id: "history", label: "History", icon: ClockIcon, badge: agents.length || undefined },
    { id: "files", label: "My Files", icon: FolderIcon },
  ];

  const content = (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[#EFEFF6] bg-white dark:border-zinc-800/80 dark:bg-[#11111d]">
      <div className="px-5 pt-6 pb-5">
        <button
          onClick={() => {
            onNavigate("home");
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFEAFE] text-[#6D3DF6] dark:bg-violet-500/20 dark:text-violet-300">
            <GraduationCapIcon className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#0F102B] dark:text-white">
            Writedown
          </span>
        </button>
      </div>

      <nav className="space-y-1 px-3">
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
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition ${
                isActive
                  ? "bg-[#EFEAFE] font-semibold text-[#5B32F0] dark:bg-violet-500/15 dark:text-violet-300"
                  : "font-medium text-[#4E5166] hover:bg-[#F6F5FC] hover:text-[#0F102B] dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-100"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="rounded-full bg-[#ECE9FA] px-2 py-0.5 text-[11px] font-semibold text-[#5B32F0] dark:bg-violet-500/20 dark:text-violet-300">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          onClick={() => {
            onSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#4E5166] transition hover:bg-[#F6F5FC] hover:text-[#0F102B] dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-100"
        >
          <span className="flex items-center gap-3">
            <SettingsIcon className="h-4 w-4 shrink-0" />
            <span>Settings</span>
          </span>
          <span
            className={`h-2 w-2 rounded-full ${
              hasKey ? "bg-emerald-500" : "bg-amber-400"
            }`}
            title={hasKey ? "Gemini API key connected" : "Gemini API key missing"}
          />
        </button>
      </nav>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-3">
        {!loading && agents.length > 0 && (
          <div>
            <p className="px-3.5 pb-1.5 text-[11px] font-semibold tracking-wider text-[#8C8FA6] uppercase dark:text-zinc-500">
              Assistants
            </p>
            <div className="space-y-0.5">
              {agents.slice(0, 8).map((agent) => {
                const selected = agent.id === activeId;
                return (
                  <button
                    key={agent.id}
                    onClick={() => {
                      onSelectAgent(agent.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition ${
                      selected
                        ? "bg-[#EFEAFE] font-semibold text-[#5B32F0] dark:bg-violet-500/15 dark:text-violet-300"
                        : "text-[#4E5166] hover:bg-[#F6F5FC] dark:text-zinc-400 dark:hover:bg-white/5"
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-sm dark:bg-white/10">
                      {agent.emoji || "🤖"}
                    </span>
                    <span className="truncate">{agent.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="p-3">
        <div className="rounded-2xl bg-[#F3F0FF] p-4 dark:bg-violet-950/35">
          <SparkleIcon className="h-4 w-4 text-[#6D3DF6] dark:text-violet-400" />
          <p className="mt-2 text-sm font-bold text-[#0F102B] dark:text-white">
            {hasKey ? "Build an Agent" : "Connect Gemini"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#5D6075] dark:text-zinc-400">
            {hasKey
              ? "Turn notes into slides, reports, and study guides."
              : "Add your free Gemini API key to unlock your AI studio."}
          </p>
          <button
            onClick={() => {
              if (hasKey) onCreate();
              else onSettings();
              onCloseMobile();
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#6D3DF6] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#5A2BE0]"
          >
            <span>{hasKey ? "New Agent" : "Add Key"}</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="border-t border-[#F0EFF7] p-3 dark:border-zinc-800/80">
        <button
          onClick={() => {
            onSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left transition hover:bg-[#F6F5FC] dark:hover:bg-white/5"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ECEAF9] text-xs font-bold text-[#3F3D56] dark:bg-violet-500/20 dark:text-violet-200">
              WD
            </span>
            <span className="truncate text-sm font-medium text-[#2A2C42] dark:text-zinc-200">
              My Workspace
            </span>
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-[#8C8FA6]" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full md:block">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
