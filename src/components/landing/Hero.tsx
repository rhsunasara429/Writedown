"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Component,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from "framer-motion";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  SparkleIcon,
} from "@/components/Icons";

/**
 * Three.js only ever loads from this client-side chunk. The hero copy is
 * server-rendered HTML and paints before the scene is requested, so the
 * headline stays the LCP element.
 */
const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => null,
});

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const subscribeToNothing = () => () => {};

/** True only after hydration — keeps client-only preferences out of SSR. */
function useIsClient() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

const containerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } },
};

const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

/**
 * The headline only slides — it never starts transparent — so the first paint
 * contains the LCP text.
 */
const headlineVariants: Variants = {
  hidden: { y: 18 },
  show: { y: 0, transition: { duration: 0.7, ease: EASE } },
};

const TRUST_ITEMS = [
  "AI included",
  "No API key",
  "No credit card",
  "Private workspace",
] as const;

/** Catches WebGL / scene failures and lets the CSS fallback stay in charge. */
class SceneErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

/**
 * Static CSS/SVG composition shown underneath the canvas. It is also the
 * permanent fallback when WebGL is unavailable, the scene throws, or the
 * client chunk fails to load.
 */
function HeroFallback({ dimmed }: { dimmed: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 grid place-items-center transition-opacity duration-700 ease-out ${
        dimmed ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="relative aspect-square w-full max-w-[470px]">
        {/* Ambient glow */}
        <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle_at_44%_38%,rgba(124,109,255,0.42),rgba(124,109,255,0.1)_42%,transparent_70%)] blur-2xl" />

        {/* Orbit rings */}
        <svg
          viewBox="0 0 400 400"
          className="absolute inset-0 h-full w-full"
          focusable="false"
        >
          <ellipse
            cx="200"
            cy="200"
            rx="152"
            ry="54"
            fill="none"
            stroke="#d7f75b"
            strokeOpacity="0.3"
            strokeWidth="1"
            transform="rotate(-16 200 200)"
          />
          <ellipse
            cx="200"
            cy="200"
            rx="168"
            ry="62"
            fill="none"
            stroke="#7c6dff"
            strokeOpacity="0.28"
            strokeWidth="1"
            transform="rotate(56 200 200)"
          />
          <circle cx="330" cy="152" r="3" fill="#d7f75b" />
        </svg>

        {/* Orb */}
        <div className="absolute left-1/2 top-1/2 h-[46%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent-lime/25 bg-[radial-gradient(circle_at_34%_28%,#2c2c55,#101222_58%,#0a0b12_100%)] shadow-[inset_0_0_45px_rgba(124,109,255,0.55),0_0_90px_-10px_rgba(124,109,255,0.6)]">
          <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_145deg,rgba(215,247,91,0.24),transparent_34%,transparent_64%,rgba(124,109,255,0.4))] opacity-70" />
          <div className="absolute inset-[18%] rounded-full border border-white/5" />
        </div>

        {/* Artifact chips */}
        <div className="absolute left-0 top-[13%] w-[37%] -rotate-6 rounded-xl border border-accent-lime/30 bg-night-soft/90 p-2.5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)]">
          <p className="text-[7px] font-semibold uppercase tracking-[0.18em] text-accent-lime">
            Slide deck · PPTX
          </p>
          <p className="mt-1 font-display text-[11px] font-semibold leading-tight text-soft-white">
            DBMS Normalization
          </p>
          <p className="mt-0.5 text-[7px] text-night-muted">10 slides</p>
        </div>

        <div className="absolute right-0 top-[24%] w-[36%] rotate-6 rounded-xl border border-accent-indigo/40 bg-night-soft/90 p-2.5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)]">
          <p className="text-[7px] font-semibold uppercase tracking-[0.18em] text-accent-indigo">
            Report · DOCX
          </p>
          <p className="mt-1 font-display text-[11px] font-semibold leading-tight text-soft-white">
            Lab report
          </p>
          <p className="mt-0.5 text-[7px] text-night-muted">6 sections</p>
        </div>

        <div className="absolute bottom-[8%] left-1/2 w-[38%] -translate-x-1/2 rotate-2 rounded-xl border border-accent-coral/35 bg-night-soft/90 p-2.5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)]">
          <p className="text-[7px] font-semibold uppercase tracking-[0.18em] text-accent-coral">
            Research
          </p>
          <p className="mt-1 font-display text-[11px] font-semibold leading-tight text-soft-white">
            Brief with sources
          </p>
          <p className="mt-0.5 text-[7px] text-night-muted">3 sources cited</p>
        </div>
      </div>
    </div>
  );
}

export default function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const isClient = useIsClient();
  const [webglSupported, setWebglSupported] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const sceneOffset = useTransform(scrollYProgress, [0, 1], [0, -48]);

  // Probe for WebGL one frame after mount, once the hero text has painted.
  // This keeps Three.js out of the critical path and lets us skip the chunk
  // entirely when the browser cannot render it.
  useEffect(() => {
    let cancelled = false;

    const frame = requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        setWebglSupported(Boolean(gl));
      } catch {
        setWebglSupported(false);
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, []);

  const enableParallax = isClient && !prefersReducedMotion;

  return (
    <section
      ref={heroRef}
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden px-4 pb-14 pt-24 sm:px-6 sm:pt-28 lg:px-8 lg:pb-16 lg:pt-32"
    >
      {/* ── Backdrop ─────────────────────────────────────────────────────── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.2]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/20 via-transparent to-transparent" />
        <div className="absolute -left-32 top-8 h-[440px] w-[440px] rounded-full bg-accent-indigo/10 blur-[120px]" />
        <div className="absolute -right-24 top-1/3 h-[360px] w-[360px] rounded-full bg-accent-lime/[0.07] blur-[110px]" />
      </div>

      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-8 xl:gap-14">
        {/* ── Copy ───────────────────────────────────────────────────────── */}
        <MotionConfig reducedMotion="user">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="mx-auto max-w-xl text-center lg:mx-0 lg:max-w-none lg:text-left"
          >
            <motion.p
              variants={fadeUpVariants}
              className="inline-flex items-center gap-2 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-3.5 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-accent-lime sm:text-[0.7rem]"
            >
              <SparkleIcon className="h-3.5 w-3.5" />
              AI study studio · free while in beta
            </motion.p>

            <motion.h1
              id="hero-heading"
              variants={headlineVariants}
              className="mt-6 text-balance font-display text-[clamp(2.5rem,8.8vw,3.9rem)] font-bold leading-[1.05] tracking-[-0.03em] text-soft-white"
            >
              Notes in.{" "}
              <span className="text-accent-lime">Ready-to-submit</span>{" "}
              work out.
            </motion.h1>

            <motion.p
              variants={fadeUpVariants}
              className="mt-5 text-pretty text-base leading-relaxed text-night-muted sm:mt-6 sm:text-lg"
            >
              Turn lecture notes and rough ideas into slide decks, reports,
              and researched answers with AI agents that finish the work — not
              just talk.
            </motion.p>

            <motion.div
              variants={fadeUpVariants}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start"
            >
              <Link
                href="/studio"
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-accent-lime px-6 py-3.5 text-sm font-semibold text-night shadow-[0_18px_50px_-22px_rgba(215,247,91,0.7)] outline-none transition-all hover:-translate-y-0.5 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
              >
                Start free
                <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#demo"
                className="inline-flex items-center justify-center rounded-xl border border-night-line bg-night-soft/60 px-6 py-3.5 text-sm font-medium text-night-muted outline-none transition-colors hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
              >
                See it in action
              </a>
            </motion.div>

            <motion.ul
              variants={fadeUpVariants}
              className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-night-muted lg:justify-start"
            >
              {TRUST_ITEMS.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <CheckIcon className="h-3.5 w-3.5 text-accent-lime" />
                  {item}
                </li>
              ))}
            </motion.ul>

            <motion.p
              variants={fadeUpVariants}
              className="mt-4 text-xs text-night-muted/80"
            >
              Built for college. Works with PDF, Word, text, and Markdown.
            </motion.p>
          </motion.div>
        </MotionConfig>

        {/* ── 3D scene (fixed aspect, CSS fallback underneath) ───────────── */}
        <motion.div
          style={enableParallax ? { y: sceneOffset } : undefined}
          className="relative mx-auto w-full max-w-[560px]"
        >
          <div className="relative aspect-square w-full">
            <HeroFallback dimmed={sceneReady} />

            {webglSupported && !sceneFailed && (
              <SceneErrorBoundary onError={() => setSceneFailed(true)}>
                <HeroScene
                  scrollProgress={scrollYProgress}
                  onReady={() => setSceneReady(true)}
                />
              </SceneErrorBoundary>
            )}
          </div>
        </motion.div>
      </div>

      {/* ── Scroll cue ───────────────────────────────────────────────────── */}
      <div className="relative z-10 mt-10 flex justify-center sm:mt-14">
        <a
          href="#demo"
          className="group inline-flex flex-col items-center gap-2 rounded-lg px-3 py-2 text-[0.65rem] font-medium uppercase tracking-[0.22em] text-night-muted/70 outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
        >
          Scroll to explore
          <ChevronDownIcon className="h-4 w-4 animate-landing-scroll-cue" />
        </a>
      </div>
    </section>
  );
}
