"use client";

import { FormEvent, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { PublicUser } from "@/lib/types";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  LoaderIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
  SparkleIcon,
  UserIcon,
} from "./Icons";

interface AuthFormProps {
  onAuthenticated: (user: PublicUser, aiReady: boolean) => void;
  initialMode?: "signup" | "signin";
  onClose?: () => void;
  /** Render without the outer card chrome when embedded in another surface (e.g. a modal). */
  bare?: boolean;
}

export default function AuthForm({
  onAuthenticated,
  initialMode,
  onClose,
  bare = false,
}: AuthFormProps) {
  const [mode, setMode] = useState<"signup" | "signin">(initialMode ?? "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function switchMode(next: "signup" | "signin") {
    setMode(next);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ user: PublicUser; aiReady: boolean }>(
        mode === "signup" ? "/api/auth/signup" : "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({
            ...(mode === "signup" ? { name } : {}),
            email,
            password,
          }),
        }
      );
      onAuthenticated(data.user, data.aiReady);
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={
        bare
          ? undefined
          : "rounded-3xl border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgba(16,16,24,0.35)] sm:p-8"
      }
    >
      <div className="flex items-center justify-between mb-6">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-soft p-1">
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              mode === "signup"
                ? "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Create account
          </button>
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              mode === "signin"
                ? "bg-surface text-ink shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Sign in
          </button>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted hover:text-ink hover:bg-surface-soft transition-colors"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <div className="mt-2">
        <h2 className="font-display text-2xl font-bold tracking-[-0.03em]">
          {mode === "signup" ? "Create your account" : "Welcome back"}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          {mode === "signup"
            ? "One account for every agent, note, deck, and report."
            : "Sign in to pick up where you left off."}
        </p>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-ink">
              Your name
            </span>
            <span className="relative block">
              <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                minLength={2}
                maxLength={60}
                autoComplete="name"
                placeholder="Aarav Sharma"
                className="w-full rounded-xl border border-line bg-paper py-3 pr-3.5 pl-10 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
              />
            </span>
          </label>
        )}

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-ink">
            Email
          </span>
          <span className="relative block">
            <MailIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
              placeholder="you@college.edu"
              className="w-full rounded-xl border border-line bg-paper py-3 pr-3.5 pl-10 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink">
            <span>Password</span>
            {mode === "signup" && (
              <span className="font-normal text-muted">8+ characters</span>
            )}
          </span>
          <span className="relative block">
            <LockIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={mode === "signup" ? 8 : 1}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder={mode === "signup" ? "Create a password" : "Your password"}
              className="w-full rounded-xl border border-line bg-paper py-3 pr-11 pl-10 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-muted transition hover:text-ink"
            >
              {showPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger/20 bg-danger/8 px-3.5 py-3 text-xs leading-relaxed text-danger"
          >
            <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            <>
              <LoaderIcon className="h-4 w-4" />
              {mode === "signup" ? "Creating your account…" : "Signing in…"}
            </>
          ) : (
            <>
              {mode === "signup" ? "Create free account" : "Sign in"}
              <ArrowRightIcon className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-muted">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="font-semibold text-primary hover:text-primary-strong"
            >
              Sign in
            </button>
          </>
        ) : (
          <>
            New to Writedown?{" "}
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="font-semibold text-primary hover:text-primary-strong"
            >
              Create an account
            </button>
          </>
        )}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <SparkleIcon className="h-3.5 w-3.5 text-primary" />
          AI included
        </span>
        <span className="inline-flex items-center gap-1.5">
          <KeyIcon className="h-3.5 w-3.5 text-primary" />
          No API keys
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldIcon className="h-3.5 w-3.5 text-primary" />
          Private when signed in
        </span>
      </div>
    </div>
  );
}