"use client";

import { MenuIcon, MoonIcon, SunIcon, ShieldIcon, ArrowRightIcon, SparkleIcon } from "./Icons";

interface Props {
  section: string;
  detail?: string;
  aiReady: boolean;
  darkMode: boolean;
  onOpenMobile: () => void;
  onToggleTheme: () => void;
  user: { guest?: boolean } | null;
  onSaveStudio?: () => void;
  credits?: number | null;
  onOpenCredits?: () => void;
  guestCredits?: number | null;
  guestCreditsLoading?: boolean;
  guestSessionExpired?: boolean;
}

export default function TopBar({
  section,
  detail,
  aiReady,
  darkMode,
  onOpenMobile,
  onToggleTheme,
  user,
  onSaveStudio,
  credits,
  onOpenCredits,
  guestCredits,
  guestCreditsLoading,
  guestSessionExpired,
}: Props) {
  const aiLabel = aiReady ? "AI included" : "AI temporarily unavailable";
  const isGuest = user === null;
  const showCredits = !isGuest && credits !== null && credits !== undefined && onOpenCredits;
  const showGuestCredits = isGuest && !guestSessionExpired && (guestCredits !== null && guestCredits !== undefined || guestCreditsLoading);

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
        <div className="flex min-w-0 items-center gap-2 overflow-hidden text-xs font-medium">
          <span className="hidden text-muted xl:inline">Studio</span>
          <span className="hidden text-line xl:inline">/</span>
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
        {/* Guest mode notice */}
        {isGuest && onSaveStudio && (
          <>
            <button
              type="button"
              onClick={onSaveStudio}
              className="inline-flex items-center gap-2 rounded-full bg-lime px-4 py-2 text-[13px] font-semibold text-[#0b0c11] shadow-[0_2px_16px_rgba(215,247,91,0.28)] transition hover:bg-lime/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 lg:hidden"
            >
              <ShieldIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              Save Studio
            </button>
            <div className="hidden items-center gap-2.5 rounded-full border border-lime/40 bg-lime/10 py-1 pl-3.5 pr-1 shadow-[0_0_22px_rgba(215,247,91,0.12)] lg:inline-flex dark:border-lime/35 dark:bg-lime/10">
              <ShieldIcon className="h-4 w-4 shrink-0 text-lime" aria-hidden="true" />
              <span className="whitespace-nowrap text-sm">
                <span className="font-semibold text-ink">Guest workspace</span>
                <span className="text-muted"> — agents reset when the tab is closed</span>
              </span>
              <button
                type="button"
                onClick={onSaveStudio}
                className="group ml-1 inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-1.5 text-sm font-semibold text-[#0b0c11] shadow-[0_2px_14px_rgba(215,247,91,0.3)] transition hover:bg-lime/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2"
              >
                Save Studio
                <ArrowRightIcon className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </>
        )}

        {/* Credit balance pill — authenticated */}
        {showCredits && (
          <button
            type="button"
            onClick={onOpenCredits}
            className="group inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-primary/30 hover:bg-surface-soft"
            aria-label={`You have ${credits} credits remaining. View credits.`}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lime text-[#101018]">
              <SparkleIcon className="h-3 w-3" />
            </span>
            <span className="font-semibold text-ink">
              {(credits as number).toLocaleString()}
            </span>
            <span className="hidden text-muted sm:inline">credits</span>
            <ArrowRightIcon className="hidden h-3 w-3 text-muted transition group-hover:translate-x-0.5 sm:inline" />
          </button>
        )}

        {/* Credit balance pill — guest */}
        {showGuestCredits && (
          guestCreditsLoading ? (
            <span
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted"
              aria-label="Loading your credits"
              role="status"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lime text-[#101018]">
                <SparkleIcon className="h-3 w-3" />
              </span>
              <span className="h-3.5 w-10 animate-pulse rounded bg-surface-soft" />
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-2 rounded-full border border-lime/40 bg-lime/10 px-2.5 py-1 text-[11px] font-medium text-ink dark:border-lime/35 dark:bg-lime/10"
              aria-label={`You have ${guestCredits} guest credits remaining`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lime text-[#101018]">
                <SparkleIcon className="h-3 w-3" />
              </span>
              <span className="font-semibold text-ink">
                {(guestCredits as number).toLocaleString()}
              </span>
              <span className="hidden text-muted sm:inline">credits</span>
            </span>
          )
        )}

        <span className="hidden items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-muted sm:inline-flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              aiReady ? "bg-success" : "bg-amber-400"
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