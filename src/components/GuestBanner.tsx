"use client";

import AuthForm from "./AuthForm";
import Modal from "./Modal";
import type { GuestWorkspace } from "@/lib/workspace/guest-store";
import { SparkleIcon } from "./Icons";

interface GuestBannerProps {
  user: { guest?: boolean };
  currentCredits?: number | null;
  requiredCredits?: number | null;
  onSignUp: (
    user: import("@/lib/types").PublicUser,
    aiReady: boolean,
    guestWorkspace?: GuestWorkspace
  ) => void;
  guestWorkspace?: GuestWorkspace;
  showAuth: boolean;
  setShowAuth: (value: boolean) => void;
}

export default function GuestBanner({
  user,
  currentCredits,
  requiredCredits,
  onSignUp,
  guestWorkspace,
  showAuth,
  setShowAuth,
}: GuestBannerProps) {
  if (!user?.guest) {
    return null;
  }

  const hasShortfall = requiredCredits !== null && requiredCredits !== undefined;

  return (
    <Modal
      open={showAuth}
      onClose={() => setShowAuth(false)}
      className="max-w-md"
      labelledBy="guest-workspace-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8">
        <div className="mb-5 pr-10">
          <h2
            id="guest-workspace-title"
            className="font-display text-2xl font-bold tracking-[-0.03em] text-ink"
          >
            Guest workspace
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Create a free account to save this studio — your guest agents move
            with you.
          </p>
        </div>

        <div className="mb-3 rounded-xl border border-line bg-paper p-3.5 sm:p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <SparkleIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="font-semibold text-ink">Your credits persist across refreshes.</p>
              <p className="mt-1 text-xs text-muted">
                Your guest balance is saved to your session and stays correct when you
                refresh the page. It is tied to this device only.
              </p>
            </div>
          </div>
        </div>

        <div className="mb-5 rounded-xl border border-line bg-paper p-3.5 sm:p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/10 text-amber-400">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <div>
              <p className="font-semibold text-ink">Guest agents are temporary.</p>
              <p className="mt-1 text-xs text-muted">
                Agents you create as a guest live in this tab only. Closing the tab or
                ending your session resets your workspace.
              </p>
            </div>
          </div>
        </div>

        {hasShortfall && (
          <div className="mb-5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
            <p className="font-semibold text-ink">
              Not enough credits for this task
            </p>
            <p className="mt-1 text-xs text-muted">
              You have {currentCredits?.toLocaleString() ?? "0"} credits, but this task
              needs about {requiredCredits.toLocaleString()} credits. No credits were
              used.
            </p>
          </div>
        )}

        <AuthForm
          bare
          onAuthenticated={(user, aiReady) => {
            onSignUp(user, aiReady, guestWorkspace);
            setShowAuth(false);
          }}
          initialMode="signup"
        />

        <p className="mt-5 text-center text-xs leading-relaxed text-muted">
          Creating an account gives you{" "}
          <span className="font-semibold text-ink">7,500 starter credits</span>, and your
          agents and work are saved to your account permanently.
        </p>
      </div>
    </Modal>
  );
}
