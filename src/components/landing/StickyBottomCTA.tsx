"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, XIcon } from "@/components/Icons";

export default function StickyBottomCTA() {
  const [dismissed, setDismissed] = useState(false);
  const [visible, setVisible] = useState(false);
  const lastY = useRef(0);
  const footerRef = useRef<HTMLDivElement>(null);

  const dismiss = useCallback(() => setDismissed(true), []);

  /* Show while scrolling down, hide while scrolling up. */
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const scrollingDown = y > lastY.current;
      setVisible(y > 300 && scrollingDown);
      lastY.current = y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Never overlap the footer — hide once it enters the viewport. */
  useEffect(() => {
    if (!footerRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible((current) => current && !entries[0].isIntersecting);
      },
      { threshold: 0 },
    );
    observer.observe(footerRef.current);
    return () => observer.disconnect();
  }, []);

  if (dismissed) return null;

  return (
    <>
      <div ref={footerRef} />
      <div
        className={`fixed left-1/2 bottom-6 -translate-x-1/2 z-50 flex flex-col items-center gap-2 rounded-2xl border border-night-line bg-night/90 backdrop-blur-xl px-4 py-3 text-night-muted outline-none shadow-2xl transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0 pointer-events-none"
        } sm:px-6 lg:hidden`}
      >
        <p className="text-[0.65rem] font-medium uppercase tracking-[0.2em] text-accent-lime/90">
          Ready to start?
        </p>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Link
            href="/studio"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent-lime px-3 py-2.5 text-xs font-semibold text-night shadow-[0_10px_24px_-8px_rgba(215,247,91,0.6)] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
          >
            Start free
            <ArrowRightIcon className="h-3 w-3" />
          </Link>
          <a
            href="/login"
            className="flex flex-1 items-center justify-center rounded-xl border border-night-line bg-night-soft px-3 py-2.5 text-xs font-medium text-night-muted hover:border-night-muted/60 hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
          >
            Sign in
          </a>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="mt-1 rounded-full p-1 text-night-muted/50 hover:text-night-muted hover:bg-night-line/40 focus-visible:ring-2 focus-visible:ring-accent-lime transition-colors"
        >
          <span className="sr-only">Dismiss</span>
          <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
