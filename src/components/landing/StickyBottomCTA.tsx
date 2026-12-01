"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, XIcon } from "@/components/Icons";

export default function StickyBottomCTA() {
  const [dismissed, setDismissed] = useState(false);
  const [visible, setVisible] = useState(false);
  const lastY = useRef(0);
  const footerVisible = useRef(false);

  const dismiss = useCallback(() => setDismissed(true), []);

  /* Show while scrolling down, hide while scrolling up. */
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const scrollingDown = y > lastY.current;
      setVisible(y > 300 && scrollingDown && !footerVisible.current);
      lastY.current = y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Never overlap the footer — hide once it enters the viewport. */
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        footerVisible.current = entry.isIntersecting;
        if (entry.isIntersecting) setVisible(false);
      },
      { threshold: 0.01 },
    );

    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  if (dismissed) return null;

  return (
    <div
      role="region"
      aria-label="Start free"
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed bottom-4 left-1/2 z-50 flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 items-center gap-2 rounded-2xl border border-night-line bg-night/90 px-3 py-2 text-night-muted shadow-2xl outline-none backdrop-blur-xl transition-opacity duration-300 ease-out motion-reduce:transition-none sm:bottom-6 sm:px-4 lg:hidden ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <p className="hidden text-[0.65rem] font-medium uppercase tracking-[0.2em] text-accent-lime sm:block">
        Ready to start?
      </p>
      <Link
        href="/studio"
        className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-accent-lime px-3 py-2.5 text-xs font-semibold text-night shadow-[0_10px_24px_-8px_rgba(215,247,91,0.6)] outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
      >
        Start free
        <ArrowRightIcon className="h-3 w-3" />
      </Link>
      <Link
        href="/login"
        className="flex min-h-10 items-center justify-center rounded-xl border border-night-line bg-night-soft px-3 py-2.5 text-xs font-medium text-night-muted outline-none hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
      >
        Sign in
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss start-free banner"
        className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full p-1 text-night-muted outline-none transition-colors hover:bg-night-line/40 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
      >
        <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
