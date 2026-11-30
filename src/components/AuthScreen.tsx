"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { apiFetch, getDeviceId } from "@/lib/client";
import type { PublicUser } from "@/lib/types";
import Brand from "./Brand";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckIcon,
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

interface Props {
  onAuthenticated: (user: PublicUser, aiReady: boolean) => void;
  backHref?: string;
  initialMode?: Mode;
}

type Mode = "signup" | "signin";

const FEATURES = [
  "Turn lecture notes into clean slide decks",
  "Draft reports without staring at a blank page",
  "Research topics with sources, not guesswork",
];

export default function AuthScreen({
  onAuthenticated,
  backHref,
  initialMode,
}: Props) {
  const [mode, setMode] = useState<Mode>(initialMode ?? "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function switchMode(next: Mode) {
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
            deviceId: getDeviceId(),
          }),
        }
      );
      onAuthenticated(data.user, data.aiReady);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-paper text-ink lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      <aside className="relative hidden overflow-hidden bg-[#101018] px-12 py-10 lg:flex lg:flex-col xl:px-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="pointer-events-none absolute -top-10 -left-24 h-80 w-80 rounded-full bg-primary/35 blur-[110px]" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-lime/10 blur-[130px]" />

        <div className="relative z-10 flex h-full flex-col">
          <Brand wordmarkClassName="text-white" />

          <div className="mt-14 max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-white/70 uppercase">
              <SparkleIcon className="h-3.5 w-3.5 text-lime" />
              AI study studio
            </div>
            <h1 className="mt-6 font-display text-[2.9rem] leading-[1.04] font-bold tracking-[-0.04em] text-white xl:text-[3.35rem]">
              Notes in.
              <br />
              Decks, reports, and
              <br />
              <span className="text-lime">better grades</span> out.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/60">
              Writedown turns your lecture notes into ready-to-submit work with AI
              agents built for college life. No prompt engineering. No blank page.
            </p>

            <ul className="mt-8 space-y-3.5">
              {FEATURES.map((feature) => (
                <li key={feature} className="flex items-center gap-3 text-sm text-white/80">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lime text-[#101018]">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto pt-10">
            <div className="animate-float-slow relative max-w-md">
              <div className="absolute -top-3 -right-3 z-10 rounded-full border border-white/15 bg-[#17181f] px-3 py-1.5 text-[10px] font-semibold text-white/70 shadow-lg">
                AI included · no API keys
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-2xl backdrop-blur">
                <div className="flex justify-end">
                  <div className="max-w-[86%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-xs leading-relaxed text-white">
                    Make a 10-slide deck on DBMS normalization
                  </div>
                </div>
                <div className="mt-3 flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime text-sm font-bold text-[#101018]">
                    S
                  </div>
                  <div className="flex-1 rounded-2xl rounded-tl-sm border border-white/10 bg-[#17181f] p-3">
                    <p className="text-xs leading-relaxed text-white/70">
                      Your deck is ready. I pulled the key ideas from your Unit 3
                      notes and kept the examples.
                    </p>
                    <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5">
                      <div className="flex h-8 w-10 items-center justify-center rounded-md bg-coral/15 text-[9px] font-bold text-coral">
                        PPTX
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold text-white">
                          DBMS Normalization
                        </p>
                        <p className="text-[10px] text-white/40">10 slides · ready</p>
                      </div>
                      <span className="rounded-md bg-lime px-2 py-1 text-[10px] font-bold text-[#101018]">
                        Open
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-6 text-xs text-white/40">
              Free to start · Built for campus · Your notes stay private
            </p>
          </div>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-8 sm:px-10 lg:justify-center lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-md">
          <div className="lg:hidden">
            <Brand />
            <h1 className="mt-8 font-display text-[2.1rem] leading-[1.08] font-bold tracking-[-0.04em]">
              Notes in.
              <br />
              <span className="text-primary">Better grades</span> out.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Your AI study studio for decks, reports, and answers.
            </p>
          </div>

          <div className="mt-10 lg:mt-0">
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgba(16,16,24,0.35)] sm:p-8">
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

              <div className="mt-6">
                <h2 className="font-display text-2xl font-bold tracking-[-0.03em]">
                  {mode === "signup" ? "Create your studio" : "Welcome back"}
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
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <LoaderIcon className="h-4 w-4" />
                      {mode === "signup" ? "Creating your studio…" : "Signing in…"}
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
            </div>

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
                Private by default
              </span>
            </div>

            {backHref && (
              <p className="mt-6 text-center">
                <Link
                  href={backHref}
                  className="text-xs font-semibold text-muted transition hover:text-ink"
                >
                  ← Back to Writedown
                </Link>
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
