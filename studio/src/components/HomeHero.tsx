"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  ArrowRightIcon,
  NotesIcon,
  ReportIcon,
  SearchIcon,
  SlidesIcon,
  SparkleIcon,
} from "./Icons";

interface Props {
  busy: boolean;
  error: string;
  onCreate: (description: string) => Promise<void>;
}

const QUICK_ACTIONS = [
  {
    label: "Upload Notes",
    icon: NotesIcon,
    prompt:
      "An assistant that turns my uploaded lecture notes into clear summaries, flashcards, and practice quizzes.",
  },
  {
    label: "Generate Slides",
    icon: SlidesIcon,
    prompt:
      "An assistant that transforms my notes and topics into clean, well-structured PowerPoint presentations.",
  },
  {
    label: "Write a Report",
    icon: ReportIcon,
    prompt:
      "An assistant that writes structured, clear academic Word reports and assignments from my notes.",
  },
  {
    label: "Search the Web",
    icon: SearchIcon,
    prompt:
      "An assistant that researches topics on the web and synthesizes concise study guides and presentations.",
  },
];

export default function HomeHero({ busy, error, onCreate }: Props) {
  const [prompt, setPrompt] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function handleSubmit() {
    const trimmed = prompt.trim();
    if (!trimmed || busy) return;
    await onCreate(trimmed);
  }

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10">
      <div className="relative z-10 mx-auto w-full max-w-3xl">
        <div className="flex flex-col-reverse items-center justify-between gap-6 md:flex-row md:gap-8">
          <div className="text-center md:text-left">
            <h1 className="text-4xl font-extrabold tracking-tight text-[#0F102B] sm:text-5xl sm:leading-[1.12] dark:text-white">
              Your AI Study
              <br />
              <span className="text-[#6D3DF6] dark:text-violet-400">Assistant</span>
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[#5D6075] dark:text-zinc-400">
              Turn your notes into insights, create study materials, and get instant help — all in
              one place.
            </p>
          </div>

          <div className="relative shrink-0">
            <Image
              src="/mascot.jpg"
              alt="AI Study Assistant Mascot"
              width={208}
              height={208}
              priority
              className="h-44 w-44 object-contain mix-blend-multiply sm:h-52 sm:w-52 dark:mix-blend-normal dark:rounded-3xl"
            />
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-[#EAE8F5] bg-white p-2.5 pl-4 shadow-[0_14px_40px_-12px_rgba(91,50,240,0.14)] transition focus-within:border-[#C5B4FA] dark:border-zinc-800 dark:bg-[#171726] dark:shadow-none">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F0FF] text-[#6D3DF6] dark:bg-violet-500/15 dark:text-violet-300">
                <SparkleIcon className="h-4 w-4" />
              </span>
              <textarea
                ref={inputRef}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                rows={2}
                placeholder={`Describe the assistant you want to create...\n(e.g. "A tutor for machine learning")`}
                className="w-full resize-none bg-transparent py-1 text-sm text-[#0F102B] outline-none placeholder:text-[#8E91A8] dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <button
              onClick={() => void handleSubmit()}
              disabled={busy || prompt.trim().length < 5}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#6D3DF6] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5A2BE0] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>{busy ? "Creating…" : "Create Agent"}</span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-3 text-center text-xs font-medium text-red-500 dark:text-red-400">
            {error}
          </p>
        )}

        <div className="mx-auto my-6 flex max-w-xl items-center gap-4">
          <div className="h-px flex-1 bg-[#E6E4F2] dark:bg-zinc-800" />
          <span className="text-xs font-medium text-[#8C8FA6] dark:text-zinc-500">or</span>
          <div className="h-px flex-1 bg-[#E6E4F2] dark:bg-zinc-800" />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                onClick={() => {
                  setPrompt(action.prompt);
                  inputRef.current?.focus();
                }}
                className="inline-flex items-center gap-2.5 rounded-xl border border-[#E8E6F3] bg-white px-4 py-2.5 text-sm font-medium text-[#2A2C42] shadow-2xs transition hover:border-[#C9BFF8] hover:bg-[#FAF9FF] dark:border-zinc-800 dark:bg-[#171726] dark:text-zinc-200 dark:hover:border-violet-500/40 dark:hover:bg-white/5"
              >
                <Icon className="h-4 w-4 text-[#4E5166] dark:text-violet-300" />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
