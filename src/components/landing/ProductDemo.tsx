"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon, SparkleIcon } from "@/components/Icons";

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
export default function ProductDemo() {
  const reducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<TabId>("slides");
  const [charIndex, setCharIndex] = useState(0);
  const [stage, setStage] = useState<"typing" | "reply" | "artifact">("typing");
  const [autoPaused, setAutoPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  const typingTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentTab = useMemo(
    () => DEMO_TABS.find((t) => t.id === activeTab),
    [activeTab]
  );

  // Computed during render — no state/effect needed.
  const tabFocusIndex = DEMO_TABS.findIndex((t) => t.id === activeTab);

  // When reduced motion is on, skip typing and show complete states immediately.
  const displayCharIndex =
    reducedMotion || charIndex >= (currentTab?.prompt.length || 0)
      ? currentTab?.prompt.length || 0
      : charIndex;
  const displayStage = reducedMotion ? "artifact" : stage;
  const typingDone = displayCharIndex >= (currentTab?.prompt.length || 0);

  // Typing animation (char by char).
  useEffect(() => {
    if (displayStage !== "typing") return;

    const prompt = currentTab?.prompt || "";
    let i = charIndex;

    const tick = () => {
      if (i < prompt.length) {
        setCharIndex(i + 1);
        i++;
      } else {
        setStage("reply");
      }
    };

    typingTimer.current = setInterval(tick, 35);
    return () => {
      if (typingTimer.current) clearInterval(typingTimer.current);
    };
  }, [displayStage, charIndex, currentTab]);

  // Stage transitions: typing → reply → artifact.
  useEffect(() => {
    if (displayStage === "reply") {
      stageTimer.current = setTimeout(() => setStage("artifact"), 700);
      return () => {
        if (stageTimer.current) clearTimeout(stageTimer.current);
      };
    }
  }, [displayStage]);

  // Auto-advance cycle every 6s.
  useEffect(() => {
    if (autoPaused) return;

    const cycle = () => {
      const idx = DEMO_TABS.findIndex((t) => t.id === activeTab);
      const next = DEMO_TABS[(idx + 1) % DEMO_TABS.length].id;
      setActiveTab(next);
      setProgress(0);
      setCharIndex(0);
      setStage("typing");
    };

    advanceTimer.current = setTimeout(cycle, 6000);
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, [activeTab, autoPaused]);

  // Progress bar.
  useEffect(() => {
    if (autoPaused) return;

    let p = 0;
    progressTimer.current = setInterval(() => {
      p = Math.min(p + (100 / (6000 / 50)), 100);
      setProgress(p);
    }, 50);

    return () => {
      if (progressTimer.current) clearInterval(progressTimer.current);
    };
  }, [autoPaused]);

  const selectTab = useCallback((id: TabId) => {
    setActiveTab(id);
    setCharIndex(0);
    setStage("typing");
    setAutoPaused(true);
    setProgress(0);
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(() => setAutoPaused(false), 12000);
  }, []);

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = (index + 1) % DEMO_TABS.length;
        selectTab(DEMO_TABS[next].id);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = (index - 1 + DEMO_TABS.length) % DEMO_TABS.length;
        selectTab(DEMO_TABS[prev].id);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectTab(DEMO_TABS[index].id);
      }
    },
    [selectTab]
  );

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearInterval(typingTimer.current);
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      if (progressTimer.current) clearInterval(progressTimer.current);
      if (stageTimer.current) clearTimeout(stageTimer.current);
    };
  }, []);

  const visiblePrompt = currentTab?.prompt.slice(0, displayCharIndex) || "";
  const isActive = (id: TabId) => id === activeTab;

  return (
    <section
      id="demo"
      aria-labelledby="demo-heading"
      className="relative isolate overflow-hidden px-4 pb-14 pt-24 sm:px-6 sm:pt-28 lg:px-8 lg:pb-16 lg:pt-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.2]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center mb-16 lg:mb-20">
          <h2
            id="demo-heading"
            className="font-display text-[clamp(2rem,5vw,2.75rem)] font-bold leading-[1.05] tracking-[-0.03em] text-soft-white"
          >
            See it in action
          </h2>
          <p className="mt-4 text-night-muted text-lg">
            Watch Writedown turn notes into finished work — no API key, no
            credit card.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-12">
          <div className="space-y-3">
            {STEPS.map((step) => {
              const isStepActive = isActive(step.tabId);
              return (
                <button
                  key={step.number}
                  type="button"
                  role="tab"
                  aria-selected={isStepActive}
                  aria-controls={`demo-panel-${step.tabId}`}
                  id={`demo-step-${step.tabId}`}
                  onClick={() => selectTab(step.tabId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectTab(step.tabId);
                    }
                  }}
                  tabIndex={0}
                  className={`flex items-start gap-4 rounded-xl border p-4 transition-all duration-300 ${
                    isStepActive
                      ? "border-accent-lime bg-accent-lime/5 shadow-[0_0_20px_rgba(215,247,91,0.15)]"
                      : "border-night-line/40 bg-night-soft/40 text-night-muted hover:border-night-line/60 hover:text-soft-white"
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                      isStepActive
                        ? "bg-accent-lime text-night"
                        : "bg-night border border-night-line text-night-muted"
                    }`}
                  >
                    {step.number}
                  </div>
                  <div className="min-w-0">
                    <h3 className={`font-semibold leading-tight ${isStepActive ? "text-soft-white" : "text-night-muted"}`}>
                      {step.title}
                    </h3>
                    <p className={`mt-1 text-xs ${isStepActive ? "text-night-muted" : "text-night-muted/70"}`}>
                      {step.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="relative flex flex-col h-[520px] lg:h-[600px]">
            <div className="flex flex-col h-full rounded-xl border border-night-line bg-night-soft shadow-2xl overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-4 border-b border-night-line bg-night/60 backdrop-blur-sm z-10">
                {DEMO_TABS.map((tab) => {
                  const idx = DEMO_TABS.indexOf(tab);
                  const isSel = isActive(tab.id);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSel}
                      aria-controls={`demo-panel-${tab.id}`}
                      id={`demo-tab-${tab.id}`}
                      onClick={() => selectTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      tabIndex={tabFocusIndex === idx ? 0 : -1}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        isSel
                          ? "bg-night text-soft-white shadow-sm"
                          : "text-night-muted/70 hover:text-soft-white hover:bg-night/40"
                      }`}
                    >
                      <SparkleIcon className="h-3 w-3" />
                      {tab.title}
                    </button>
                  );
                })}
              </div>

              <div className="h-1 bg-night-line/30 relative">
                <motion.div
                  className="h-full bg-accent-lime"
                  style={{ width: `${progress}%` }}
                  transition={{ duration: 0.1 }}
                />
                {autoPaused && (
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-accent-lime">
                    Paused
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div aria-live="polite">
                  {currentTab && (
                    <>
                      <div className="flex justify-end">
                        <motion.div
                          initial={{ opacity: 0, x: 10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          className="max-w-[80%] rounded-xl border border-night-line bg-night/40 p-3 text-sm text-night-muted"
                        >
                          {visiblePrompt}
                          {typingDone ? null : (
                            <span className="ml-1 animate-blink text-accent-lime">▋</span>
                          )}
                        </motion.div>
                      </div>

                      {displayStage !== "typing" && (
                        <>
                          <div className="flex justify-start">
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 10 }}
                              className="max-w-[80%] rounded-xl border border-night-line/50 bg-night p-3 text-sm text-night-muted/90"
                            >
                              {currentTab.reply}
                            </motion.div>
                          </div>

                          {displayStage === "artifact" && (
                            <motion.div
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="flex justify-center"
                            >
                              <div className="w-full max-w-xs rounded-xl border border-night-line bg-night/60 p-4 shadow-lg">
                                <div className="flex items-center justify-between mb-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-night-muted">
                                    {currentTab.artifact.label}
                                  </p>
                                  <span
                                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-night"
                                    style={{ color: currentTab.artifact.accent }}
                                  >
                                    {currentTab.artifact.badge}
                                  </span>
                                </div>
                                <h4 className="font-display font-semibold text-soft-white">
                                  {currentTab.artifact.title}
                                </h4>
                                <p className="mt-1 text-xs text-night-muted">
                                  {currentTab.artifact.meta}
                                </p>
                                <div className="mt-4 flex items-center gap-2">
                                  <Link
                                    href="/studio"
                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-accent-lime/30 bg-accent-lime/10 px-3 py-2 text-[11px] font-semibold text-accent-lime transition-colors hover:bg-accent-lime/20 focus-visible:ring-2 focus-visible:ring-accent-lime"
                                  >
                                    Open in studio
                                    <ArrowRightIcon className="h-3 w-3" />
                                  </Link>
                                  <span className="ml-auto text-[10px] text-night-muted/60">
                                    Preview
                                  </span>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>

                <div className="border-t border-night-line/40 bg-night p-4">
                  <div className="flex items-center gap-2 rounded-xl border border-night-line bg-night/40 px-3 py-2">
                    <input
                      type="text"
                      placeholder="Ask your agent about your material…"
                      readOnly
                      className="bg-transparent border-none outline-none text-sm text-soft-white w-full"
                      aria-label="Mock chat input — demo only, not interactive"
                    />
                    <button
                      aria-label="Send — demo only, not interactive"
                      disabled
                      className="p-1.5 text-night-muted/50 disabled:opacity-50"
                    >
                      <ChevronDownIcon className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="mt-2 text-[10px] text-night-muted/60">
                    Demo preview — messages are simulated, not live.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col items-center justify-center gap-3 rounded-2xl border border-accent-lime/30 bg-accent-lime/5 px-6 py-8 lg:px-10 lg:py-12 text-center">
            <p className="text-sm font-semibold text-night-muted/70 uppercase tracking-wider">
              Mock demo — simulated workflow
            </p>
            <Link
              href="/studio"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent-lime px-8 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] transition-all hover:-translate-y-0.5 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
            >
              Open the real studio — free
              <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
      </div>
    </section>
  );
}