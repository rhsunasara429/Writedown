"use client";

import Link from "next/link";
import Brand from "./Brand";
import AuthForm from "./AuthForm";
import {
  CheckIcon,
  SparkleIcon,
} from "./Icons";

interface Props {
  onAuthenticated: (user: import("@/lib/types").PublicUser, aiReady: boolean) => void;
  backHref?: string;
  initialMode?: "signup" | "signin";
}

const FEATURES = [
  "Build agents for presentations, reports, study, and research",
  "Add your instructions and files once, reuse every time",
  "AI included — no API key or credit card needed",
] as const;

export default function AuthScreen({
  onAuthenticated,
  backHref,
  initialMode,
}: Props) {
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
              Academic agent builder
            </div>
            <h1 className="mt-6 font-display text-[2.9rem] leading-[1.04] font-bold tracking-[-0.04em] text-white xl:text-[3.35rem]">
              Notes in.
              <br />
              Editable drafts out.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/60">
              Writedown helps you build agents for decks, reports, study, and research.
              No prompt engineering. No blank page.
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
                    Turn these notes into a deck for Thursday&apos;s seminar
                  </div>
                </div>
                <div className="mt-3 flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime text-sm font-bold text-[#101018]">
                    S
                  </div>
                  <div className="flex-1 rounded-2xl rounded-tl-sm border border-white/10 bg-[#17181f] p-3">
                    <p className="text-xs leading-relaxed text-white/70">
                      Done. I used your Lecture 7 notes and kept the normalization examples.
                    </p>
                    <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5">
                      <div className="flex h-8 w-10 items-center justify-center rounded-md bg-coral/15 text-[9px] font-bold text-coral">
                        PPTX
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold text-white">
                          DBMS Normalization
                        </p>
                        <p className="text-[10px] text-white/40">PPTX · speaker notes</p>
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
              Completely free during beta · Built for campus · Private when signed in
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
              <span className="text-primary">Editable drafts</span> out.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Your AI agent builder for decks, reports, study, and research.
            </p>
          </div>

          <div className="mt-10 lg:mt-0">
            <AuthForm onAuthenticated={onAuthenticated} initialMode={initialMode} />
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
      </main>
    </div>
  );
}