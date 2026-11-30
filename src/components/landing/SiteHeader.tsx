"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useCallback } from "react";
import Brand from "@/components/Brand";
import { HamburgerIcon, CloseIcon } from "@/components/Icons";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Templates", href: "#templates" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
] as const;

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  /* ── scroll state ─────────────────────────────────────────────────────── */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    // passive listener — no forced layout
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ── close on Escape ──────────────────────────────────────────────────── */
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  /* ── trap scroll when menu open ───────────────────────────────────────── */
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  /* ── header classes ───────────────────────────────────────────────────── */
  const headerBase =
    "fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-out";
  const headerScrolled = scrolled
    ? "bg-night/90 backdrop-blur-xl border-b border-night-line/80 shadow-[0_1px_0_0_rgba(255,255,255,0.04)]"
    : "bg-night/60 backdrop-blur-md border-b border-night-line/40";

  return (
    <>
      {/* ── Skip link ─────────────────────────────────────────────────── */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-accent-lime focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-night focus:outline-none"
      >
        Skip to content
      </a>

      <header className={`${headerBase} ${headerScrolled}`} role="banner">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">

          {/* Brand */}
          <Link
            href="/"
            className="shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent-lime"
            aria-label="Writedown — go to homepage"
          >
            <Brand
              markClassName="h-8 w-8"
              wordmarkClassName="text-soft-white"
            />
          </Link>

          {/* Desktop nav — center/right */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex md:flex-1 md:items-center md:justify-center"
          >
            <ul className="flex items-center gap-1" role="list">
              {NAV_LINKS.map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Desktop actions */}
          <div className="hidden md:flex md:shrink-0 md:items-center md:gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
            >
              Sign in
            </Link>
            <Link
              href="/studio"
              className="rounded-lg bg-accent-lime px-4 py-1.5 text-sm font-semibold text-night outline-none transition-all hover:brightness-110 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent-lime focus-visible:ring-offset-night"
            >
              Start free
            </Link>
          </div>

          {/* Mobile spacer + toggle */}
          <div className="ml-auto flex items-center md:hidden">
            <button
              ref={toggleRef}
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((v) => !v)}
              className="rounded-lg p-2 text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
            >
              {menuOpen ? (
                <CloseIcon className="h-5 w-5" />
              ) : (
                <HamburgerIcon className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* ── Mobile slide-down panel ───────────────────────────────────── */}
        <div
          id="mobile-menu"
          ref={menuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className={[
            "overflow-hidden border-t border-night-line/40 bg-night/95 backdrop-blur-xl transition-all duration-300 ease-out md:hidden",
            menuOpen ? "max-h-[480px] opacity-100" : "max-h-0 opacity-0",
          ].join(" ")}
        >
          <nav aria-label="Mobile navigation">
            <ul className="flex flex-col px-4 pb-4 pt-2" role="list">
              {NAV_LINKS.map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={closeMenu}
                    className="flex items-center rounded-lg px-3 py-3 text-base font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-lime"
                  >
                    {label}
                  </a>
                </li>
              ))}
              <li className="mt-3 border-t border-night-line/40 pt-3">
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="flex items-center rounded-lg px-3 py-3 text-base font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-lime"
                >
                  Sign in
                </Link>
              </li>
              <li className="mt-2">
                <Link
                  href="/studio"
                  onClick={closeMenu}
                  className="flex items-center justify-center rounded-lg bg-accent-lime px-4 py-3 text-base font-semibold text-night outline-none transition-all hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night"
                >
                  Start free
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}
