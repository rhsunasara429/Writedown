"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import Link from "next/link";
import {
  ArrowRightIcon,
  PauseIcon,
  PlayIcon,
  SendIcon,
  SparkleIcon,
} from "@/components/Icons";
import { useMediaQuery } from "@/lib/use-media-query";

type TabId = "slides" | "report" | "research";

interface DemoTab {
  id: TabId;
  title: string;
  prompt: string;
  reply: string;
  artifact: {
    label: string;
    badge: string;
    title: string;
    meta: string;
    accent: string;
  };
}

const DEMO_TABS: DemoTab[] = [
  {
    id: "slides",
    title: "Slide deck",
    prompt: "Make a 10-slide deck on DBMS normalization from my notes",
    reply:
      "I've analyzed your notes and built a 10-slide deck on DBMS normalization. It covers 1NF, 2NF, 3NF, and BCNF with speaker notes on each slide. You can export it as PPTX.",
    artifact: {
      label: "SLIDE DECK",
      badge: "PPTX",
      title: "DBMS Normalization",
      meta: "10 slides · speaker notes",
      accent: "#d7f75b",
    },
  },
  {
    id: "report",
    title: "Report",
    prompt: "Write a one-page lab report on enzyme kinetics",
    reply:
      "Your lab report on enzyme kinetics is ready. It includes Introduction, Methods, Results, and Discussion sections formatted in APA style. Export as DOCX.",
    artifact: {
      label: "REPORT",
      badge: "DOCX",
      title: "Lab report",
      meta: "6 sections · APA format",
      accent: "#7c6dff",
    },
  },
  {
    id: "research",
    title: "Research",
    prompt: "Find current sources on renewable energy storage for my research brief",
    reply:
      "I found 3 current sources on renewable energy storage. Here's a summary with citations you can use in your brief.",
    artifact: {
      label: "RESEARCH BRIEF",
      badge: "SOURCES",
      title: "Renewable energy storage",
      meta: "3 sources cited",
      accent: "#ff7a59",
    },
  },
];

const STEPS = [
  {
    number: 1,
    title: "Describe your agent",
    description: "Plain English — no prompt engineering needed.",
    tabId: "slides" as TabId,
  },
  {
    number: 2,
    title: "Give it your material",
    description: "Upload PDF, Word, text, or Markdown files.",
    tabId: "report" as TabId,
  },
  {
    number: 3,
    title: "Get finished files",
    description: "Download PPTX decks and DOCX reports.",
    tabId: "research" as TabId,
  },
] as const;

const CYCLE_MS = 7000;
const RESUME_AFTER_MS = 12000;
const TYPE_MS = 35;

export default function ProductDemo() {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: 0.15 });
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>("slides");
  // Start on the finished state so the server-rendered demo has real content
  // even before JavaScript runs. Motion starts once the section is in view.
  const [charIndex, setCharIndex] = useState(DEMO_TABS[0].prompt.length);
  const [stage, setStage] = useState<"typing" | "reply" | "artifact">("artifact");
  const [autoPaused, setAutoPaused] = useState(false);
  const [rotationPaused, setRotationPaused] = useState(false);
  const [started, setStarted] = useState(false);

  const currentTab = useMemo(
    () => DEMO_TABS.find((tab) => tab.id === activeTab) ?? DEMO_TABS[0],
    [activeTab],
  );

  const tabFocusIndex = DEMO_TABS.findIndex((tab) => tab.id === activeTab);

  // Framer's viewport callback is an event, not an effect, so the first
  // in-view moment can start the auto cycle without a cascading render. The
  // first tab stays fully rendered so the panel never opens on empty space;
  // typing begins when the demo rotates to the next example.
  const handleViewportEnter = useCallback(() => {
    if (started) return;
    setStarted(true);
  }, [started]);

  // Reduced motion gets a completely static demo: no typing, no rotation.
  const displayStage = !started || reducedMotion ? "artifact" : stage;
  const displayCharIndex =
    !started || reducedMotion ? currentTab.prompt.length : charIndex;
  const typingDone = displayCharIndex >= currentTab.prompt.length;

  const shouldRotate =
    started &&
    inView &&
    !autoPaused &&
    !rotationPaused &&
    !reducedMotion;

  /* ── typing ───────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!started || reducedMotion || displayStage !== "typing") return;

    if (charIndex >= currentTab.prompt.length) {
      const timer = setTimeout(() => setStage("reply"), 120);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      setCharIndex((value) => Math.min(value + 1, currentTab.prompt.length));
    }, TYPE_MS);

    return () => clearTimeout(timer);
  }, [charIndex, currentTab.prompt.length, displayStage, reducedMotion, started]);

  /* ── reply → artifact ─────────────────────────────────────────────────── */
  useEffect(() => {
    if (displayStage !== "reply") return;
    const timer = setTimeout(() => setStage("artifact"), 700);
    return () => clearTimeout(timer);
  }, [displayStage]);

  /* ── auto-advance, paused off-screen and under reduced motion ─────────── */
  useEffect(() => {
    if (!shouldRotate) return;

    const timer = setTimeout(() => {
      const index = DEMO_TABS.findIndex((tab) => tab.id === activeTab);
      const next = DEMO_TABS[(index + 1) % DEMO_TABS.length];
      setActiveTab(next.id);
      setCharIndex(0);
      setStage("typing");
    }, CYCLE_MS);

    return () => clearTimeout(timer);
  }, [activeTab, shouldRotate]);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  const selectTab = useCallback((id: TabId) => {
    setActiveTab(id);
    setCharIndex(0);
    setStage("typing");
    setAutoPaused(true);

    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      setAutoPaused(false);
    }, RESUME_AFTER_MS);
  }, []);

  const toggleRotation = useCallback(() => {
    const next = !rotationPaused;
    setRotationPaused(next);
    if (!next) {
      setAutoPaused(false);
    }
  }, [rotationPaused]);

  const handleTabKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex = index;

      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % DEMO_TABS.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + DEMO_TABS.length) % DEMO_TABS.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = DEMO_TABS.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      const nextId = DEMO_TABS[nextIndex].id;
      selectTab(nextId);
      requestAnimationFrame(() => {
        document.getElementById(`demo-tab-${nextId}`)?.focus();
      });
    },
    [selectTab],
  );

  const visiblePrompt = currentTab.prompt.slice(0, displayCharIndex);
  const isActive = (id: TabId) => id === activeTab;

  return (
    <motion.section
      ref={sectionRef}
      id="demo"
      aria-labelledby="demo-heading"
      onViewportEnter={handleViewportEnter}
      viewport={{ amount: 0.15 }}
      className="relative isolate overflow-hidden px-4 pb-14 pt-24 sm:px-6 sm:pt-28 lg:px-8 lg:pb-16 lg:pt-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.2]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-14 max-w-2xl text-center sm:mb-16 lg:mb-20">
          <h2
            id="demo-heading"
            className="text-balance font-display text-[clamp(2rem,5vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-soft-white"
          >
            See it in action
          </h2>
          <p className="mt-4 text-pretty text-lg text-night-muted">
            Watch Writedown turn notes into finished work — no API key, no
            credit card.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="space-y-3">
            {STEPS.map((step) => {
              const isStepActive = isActive(step.tabId);
              return (
                <button
                  key={step.number}
                  type="button"
                  aria-pressed={isStepActive}
                  aria-controls="demo-panel"
                  onClick={() => selectTab(step.tabId)}
                  className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night ${
                    isStepActive
                      ? "border-accent-lime bg-accent-lime/5 shadow-[0_0_20px_rgba(215,247,91,0.15)]"
                      : "border-night-line/40 bg-night-soft/40 text-night-muted hover:border-night-line/60 hover:text-soft-white"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-300 ${
                      isStepActive
                        ? "bg-accent-lime text-night"
                        : "border border-night-line bg-night text-night-muted"
                    }`}
                  >
                    {step.number}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block font-semibold leading-tight ${
                        isStepActive ? "text-soft-white" : "text-night-muted"
                      }`}
                    >
                      {step.title}
                    </span>
                    <span
                      className={`mt-1 block text-xs ${
                        isStepActive
                          ? "text-night-muted"
                          : "text-night-muted/90"
                      }`}
                    >
                      {step.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex h-[clamp(440px,80dvh,640px)] flex-col overflow-hidden rounded-xl border border-night-line bg-night-soft shadow-2xl">
            <div
              role="tablist"
              aria-label="Demo examples"
              className="scrollbar-hide flex items-center gap-2 overflow-x-auto border-b border-night-line bg-night/60 px-4 py-2 backdrop-blur-sm"
            >
                {DEMO_TABS.map((tab, index) => {
                  const isSelected = isActive(tab.id);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls="demo-panel"
                      id={`demo-tab-${tab.id}`}
                      onClick={() => selectTab(tab.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      tabIndex={tabFocusIndex === index ? 0 : -1}
                      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-lime ${
                        isSelected
                          ? "bg-night text-soft-white shadow-sm"
                          : "text-night-muted hover:bg-night/40 hover:text-soft-white"
                      }`}
                    >
                      <SparkleIcon className="h-3 w-3" />
                      {tab.title}
                    </button>
                  );
                })}
            </div>

            <div
              id="demo-panel"
              role="tabpanel"
              aria-labelledby={`demo-tab-${activeTab}`}
              tabIndex={0}
              className="flex min-h-0 flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-lime"
            >
              <div className="relative flex h-10 items-center gap-2 border-b border-night-line/30 px-4">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-night-line/30"
                >
                  {shouldRotate && (
                    <div
                      key={activeTab}
                      className="animate-demo-progress h-full origin-left bg-accent-lime"
                    />
                  )}
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-night-muted">
                  {reducedMotion
                    ? "Static demo"
                    : rotationPaused || autoPaused
                      ? "Paused"
                      : "Auto demo"}
                </span>
                {!reducedMotion && (
                  <button
                    type="button"
                    onClick={toggleRotation}
                    aria-pressed={rotationPaused}
                    aria-label={
                      rotationPaused
                        ? "Play the demo automatically"
                        : "Pause the demo automatically"
                    }
                    className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
                  >
                    {rotationPaused ? (
                      <PlayIcon className="h-3 w-3" />
                    ) : (
                      <PauseIcon className="h-3 w-3" />
                    )}
                    {rotationPaused ? "Play" : "Pause"}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-xl border border-night-line bg-night/40 p-3 text-sm text-night-muted">
                      {visiblePrompt}
                      {typingDone ? null : (
                        <span className="animate-blink ml-1 text-accent-lime">
                          ▋
                        </span>
                      )}
                    </div>
                  </div>

                  {displayStage !== "typing" && (
                    <div className="animate-fade-up flex justify-start">
                      <div className="max-w-[85%] rounded-xl border border-night-line/50 bg-night p-3 text-sm text-night-muted">
                        {currentTab.reply}
                      </div>
                    </div>
                  )}

                  {displayStage === "artifact" && (
                    <div className="animate-fade-up flex justify-center">
                      <div className="w-full max-w-xs rounded-xl border border-night-line bg-night/60 p-4 shadow-lg">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-night-muted">
                            {currentTab.artifact.label}
                          </p>
                          <span
                            className="rounded bg-night px-2 py-0.5 text-[10px] font-semibold"
                            style={{ color: currentTab.artifact.accent }}
                          >
                            {currentTab.artifact.badge}
                          </span>
                        </div>
                        <h3 className="font-display font-semibold text-soft-white">
                          {currentTab.artifact.title}
                        </h3>
                        <p className="mt-1 text-xs text-night-muted">
                          {currentTab.artifact.meta}
                        </p>
                        <div className="mt-4 flex items-center gap-2">
                          <Link
                            href="/studio"
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-accent-lime/30 bg-accent-lime/10 px-3 py-2 text-[11px] font-semibold text-accent-lime outline-none transition-colors hover:bg-accent-lime/20 focus-visible:ring-2 focus-visible:ring-accent-lime"
                          >
                            Open in studio
                            <ArrowRightIcon className="h-3 w-3" />
                          </Link>
                          <span className="ml-auto text-[10px] text-night-muted">
                            Preview
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t border-night-line/40 bg-night p-4">
                <div className="flex items-center gap-2 rounded-xl border border-night-line bg-night/40 px-3 py-2">
                  <input
                    type="text"
                    placeholder="Ask your agent about your material…"
                    readOnly
                    className="min-h-10 w-full rounded-md border-none bg-transparent text-sm text-soft-white outline-none placeholder:text-night-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-lime"
                    aria-label="Mock chat input — demo only, not interactive"
                  />
                  <button
                    type="button"
                    aria-label="Send — demo only, not interactive"
                    disabled
                    className="inline-flex min-h-10 min-w-10 items-center justify-center p-1.5 text-night-muted/70 disabled:opacity-50"
                  >
                    <SendIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 text-[10px] text-night-muted">
                  Demo preview — messages are simulated, not live.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-center gap-3 rounded-2xl border border-accent-lime/30 bg-accent-lime/5 px-6 py-8 text-center sm:mt-16 lg:px-10 lg:py-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-night-muted">
            Mock demo — simulated workflow
          </p>
          <Link
            href="/studio"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-lime px-8 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] outline-none transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_26px_70px_-20px_rgba(215,247,91,0.55)] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night motion-reduce:hover:translate-y-0"
          >
            Open the real studio — free
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
