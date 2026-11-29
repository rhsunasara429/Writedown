"use client";

import { MenuIcon, MoonIcon, SunIcon } from "./Icons";

interface Props {
  section: string;
  detail?: string;
  aiReady: boolean;
  hasPersonalKey: boolean;
  darkMode: boolean;
  onOpenMobile: () => void;
  onToggleTheme: () => void;
}

export default function TopBar({
  section,
  detail,
  aiReady,
  hasPersonalKey,
  darkMode,
  onOpenMobile,
  onToggleTheme,
}: Props) {
  const aiLabel = aiReady ? "AI included" : hasPersonalKey ? "Personal key" : "AI needs a key";

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onOpenMobile}
          aria-label="Open menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink transition hover:bg-surface-soft md:hidden"
        >
          <MenuIcon className="h-4 w-4" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
          <span className="hidden text-muted sm:inline">Studio</span>
          <span className="hidden text-line sm:inline">/</span>
          <span className="truncate font-semibold text-ink">{section}</span>
          {detail && (
            <>
              <span className="text-line">/</span>
              <span className="truncate text-muted">{detail}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-muted sm:inline-flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              aiReady || hasPersonalKey ? "bg-success" : "bg-amber-400"
            }`}
          />
          {aiLabel}
        </span>
        <button
          onClick={onToggleTheme}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink transition hover:bg-surface-soft"
        >
          {darkMode ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
