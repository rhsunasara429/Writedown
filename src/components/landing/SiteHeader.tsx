"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Brand from "@/components/Brand";
import { HamburgerIcon, CloseIcon } from "@/components/Icons";

const NAV_LINKS = [
  { label: "Skills", href: "#skills" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Workspace", href: "#workspace" },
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

  /**
   * In-page links move focus to their target as well as scrolling to it.
   * Without this, keyboard focus stays on a link that is about to disappear
   * inside the closed mobile panel.
   */
  const focusTarget = useCallback((href: string) => {
    if (!href.startsWith("#")) return;
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(href);
      if (!target) return;
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
    });
  }, []);

  const closeMenu = useCallback(
    (href?: string) => {
      setMenuOpen(false);
      if (href) focusTarget(href);
    },
    [focusTarget],
  );

  /* ── focus trap + Escape while the mobile menu is open ────────────────── */
  useEffect(() => {
    if (!menuOpen) return;

    const panel = menuRef.current;
    const toggle = toggleRef.current;
    if (!panel) return;

    // The menu is modal on small screens. `inert` on the page landmarks keeps
    // screen-reader and keyboard navigation inside the open panel.
    const background = [
      document.querySelector("main"),
      document.querySelector("footer"),
    ].filter((element): element is HTMLElement => Boolean(element));
    background.forEach((element) => element.setAttribute("inert", ""));

    const getFocusable = () =>
      [
        ...(toggle ? [toggle] : []),
        ...Array.from(
          panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
        ),
      ].filter((element) => element.offsetParent !== null);

    // Move focus into the menu without stealing the scroll position.
    const frame = requestAnimationFrame(() => {
      panel.querySelector<HTMLElement>("a[href]")?.focus({
        preventScroll: true,
      });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        toggle?.focus();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      background.forEach((element) => element.removeAttribute("inert"));
    };
  }, [menuOpen]);

  /* ── lock page scroll while menu is open ──────────────────────────────── */
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  /* ── header classes ───────────────────────────────────────────────────── */
  const headerBase =
    "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow] duration-300 ease-out";
  const headerScrolled = scrolled
    ? "bg-black/90 backdrop-blur-xl border-b border-night-line/80 shadow-[0_1px_0_0_rgba(255,255,255,0.04)]"
    : "bg-black/60 backdrop-blur-md border-b border-night-line/40";

  return (
    <>
      {/* ── Skip link ─────────────────────────────────────────────────── */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-accent-lime focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-night focus:outline-none focus:ring-2 focus:ring-night"
      >
        Skip to content
      </a>

      <header className={`${headerBase} ${headerScrolled}`} role="banner">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link
            href="/"
            className="inline-flex min-h-10 shrink-0 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent-lime"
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
            className="hidden lg:flex lg:flex-1 lg:items-center lg:justify-center"
          >
            <ul className="flex items-center gap-1" role="list">
              {NAV_LINKS.map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={() => focusTarget(href)}
                    className="inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Desktop actions */}
          <div className="hidden lg:flex lg:shrink-0 lg:items-center lg:gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
            >
              Sign in
            </Link>
            <Link
              href="/studio"
              className="inline-flex min-h-10 items-center rounded-full bg-accent-lime px-4 py-2 text-sm font-semibold text-night outline-none transition-all hover:brightness-110 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent-lime focus-visible:ring-offset-night"
            >
              Build an agent
            </Link>
          </div>

          {/* Mobile spacer + toggle */}
          <div className="ml-auto flex items-center lg:hidden">
            <button
              ref={toggleRef}
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((value) => !value)}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg p-2 text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-accent-lime"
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
          aria-hidden={!menuOpen}
          inert={!menuOpen}
          className={[
            "overflow-hidden border-t border-night-line/40 bg-night/95 backdrop-blur-xl transition-[max-height,opacity] duration-300 ease-out lg:hidden",
            menuOpen ? "max-h-[520px] opacity-100" : "max-h-0 opacity-0",
          ].join(" ")}
        >
          <nav aria-label="Mobile navigation">
            <ul className="flex flex-col px-4 pb-4 pt-2" role="list">
              {NAV_LINKS.map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={() => closeMenu(href)}
                    className="flex min-h-12 items-center rounded-lg px-3 py-3 text-base font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-lime"
                  >
                    {label}
                  </a>
                </li>
              ))}
              <li className="mt-3 border-t border-night-line/40 pt-3">
                <Link
                  href="/login"
                  onClick={() => closeMenu()}
                  className="flex min-h-12 items-center rounded-lg px-3 py-3 text-base font-medium text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-lime"
                >
                  Sign in
                </Link>
              </li>
              <li className="mt-2">
                <Link
                  href="/studio"
                  onClick={() => closeMenu()}
                  className="flex min-h-12 items-center justify-center rounded-lg bg-accent-lime px-4 py-3 text-base font-semibold text-night outline-none transition-all hover:brightness-110 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent-lime focus-visible:ring-offset-night"
                >
                  Build an agent
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}
