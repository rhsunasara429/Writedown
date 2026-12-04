"use client";

import AuthForm from "./AuthForm";
import type { GuestWorkspace } from "@/lib/workspace/guest-store";

interface GuestBannerProps {
  user: { guest?: boolean };
  onSignUp: (user: import("@/lib/types").PublicUser, aiReady: boolean, guestWorkspace?: GuestWorkspace) => void;
  guestWorkspace?: GuestWorkspace;
  showAuth: boolean;
  setShowAuth: (value: boolean) => void;
}

export default function GuestBanner({ user, onSignUp, guestWorkspace, showAuth, setShowAuth }: GuestBannerProps) {
  if (!user?.guest || !showAuth) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="w-full max-w-md animate-slide-up">
        <AuthForm
          onAuthenticated={(user, aiReady) => {
            onSignUp(user, aiReady, guestWorkspace);
            setShowAuth(false);
          }}
          initialMode="signup"
          onClose={() => setShowAuth(false)}
        />
      </div>
    </div>
  );
}
