"use client";

import Link from "next/link";
import { useState } from "react";
import { ShieldIcon, XIcon } from "@/components/Icons";

interface GuestBannerProps {
  user: { guest?: boolean };
}

const STORAGE_KEY = "wd:guest-banner-dismissed";

function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function GuestBanner({ user }: GuestBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(readDismissed);

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // sessionStorage unavailable — dismissal still applies for session.
    }
  };

  if (!user?.guest || dismissed) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-lime/20 bg-lime/5 px-4 py-3 text-sm text-ink sm:px-6">
      <div className="flex items-center gap-2">
        <ShieldIcon className="h-4 w-4 shrink-0 text-lime" />
        <p className="leading-relaxed">
          You&rsquo;re working on this device only. Create a free account to keep
          your agents and files.
        </p>
      </div>
      <Link
        href="/login?mode=signup"
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-lime/40 bg-lime px-3 py-1.5 text-xs font-semibold text-[#101018] shadow-sm transition-all hover:brightness-105 focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2"
      >
        Save my studio
        <span aria-hidden="true">&rarr;</span>
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="rounded-md p-1 text-muted hover:text-ink hover:bg-surface-soft transition-colors"
      >
        <span className="sr-only">Dismiss</span>
        <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
