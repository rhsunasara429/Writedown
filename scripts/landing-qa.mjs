/**
 * Landing-page QA: responsive layout, reduced motion, and no-JS fallbacks.
 *
 * Usage:
 *   npm run qa:landing
 *   LANDING_URL=http://localhost:3001 npm run qa:landing
 *
 * The script expects a running Next.js server. Screenshots are written to
 * `qa-artifacts/landing/` (git-ignored) for visual review.
 */

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.LANDING_URL ?? "http://localhost:3000";
const OUT_DIR = path.resolve("qa-artifacts/landing");
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const SECTION_IDS = [
  "demo",
  "features",
  "how-it-works",
  "templates",
  "comparison",
  "pricing",
  "faq",
  "final-cta",
];

fs.mkdirSync(OUT_DIR, { recursive: true });

const failures = [];
let checks = 0;

function check(name, condition, detail = "") {
  checks += 1;
  if (!condition) {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    console.log(`ok    ${name}`);
  }
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = "auto";
    const step = Math.max(180, window.innerHeight * 0.5);
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }

    // Horizontal carousels (template cards on small screens) only reveal
    // cards that actually enter the viewport, so exercise them too.
    for (const carousel of document.querySelectorAll(".overflow-x-auto")) {
      carousel.scrollIntoView({ block: "center" });
      await new Promise((resolve) => setTimeout(resolve, 150));
      const step = Math.max(200, carousel.clientWidth * 0.6);
      for (let left = 0; left <= carousel.scrollWidth; left += step) {
        carousel.scrollTo({ left, behavior: "auto" });
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      carousel.scrollTo({ left: 0, behavior: "auto" });
    }

    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(600);
}

async function collectMetrics(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const root = document.documentElement;
    const isRendered = (el) => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2;
    };

    const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
      .filter(isRendered)
      .map((el) => ({
        level: Number(el.tagName.slice(1)),
        text: (el.textContent ?? "").trim().slice(0, 60),
      }));

    const headingOverflow = [...document.querySelectorAll("h1,h2")]
      .filter(isRendered)
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => (el.textContent ?? "").trim().slice(0, 60));

    const smallTargets = [
      ...document.querySelectorAll("a,button,summary,[role=tab]"),
    ]
      .filter(isRendered)
      .filter(
        (el) =>
          !el.closest('[aria-hidden="true"]') && !el.closest("[inert]"),
      )
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          tag: el.tagName,
          text: (el.textContent ?? "").trim().slice(0, 40),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter((target) => target.width < 40 || target.height < 40);

    return {
      viewportWidth: vw,
      scrollWidth: root.scrollWidth,
      horizontalOverflow: root.scrollWidth > vw + 1,
      h1Count: document.querySelectorAll("h1").length,
      headings,
      headingOverflow,
      smallTargets,
      landmarks: {
        header: Boolean(document.querySelector("header")),
        main: Boolean(document.querySelector("main")),
        footer: Boolean(document.querySelector("footer")),
        nav: document.querySelectorAll("nav").length,
      },
      heroOpacity: (() => {
        const p = document.querySelector("#hero-heading ~ p");
        return p ? getComputedStyle(p).opacity : null;
      })(),
    };
  });
}

async function checkHeadingOrder(page) {
  const levels = await page.evaluate(() =>
    [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
      .filter((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 2 &&
          rect.height > 2
        );
      })
      .map((el) => Number(el.tagName.slice(1))),
  );

  let previous = 0;
  const jumps = [];
  for (const level of levels) {
    if (previous && level > previous + 1) {
      jumps.push(`${previous} → ${level}`);
    }
    previous = level;
  }
  check("heading levels never skip", jumps.length === 0, jumps.join(", "));
}

async function checkStickyHeader(page) {
  const overlap = await page.evaluate((sectionIds) => {
    document.documentElement.style.scrollBehavior = "auto";
    const header = document.querySelector("header");
    if (!header) return ["missing header"];
    const headerBottom = header.getBoundingClientRect().bottom;
    const problems = [];

    for (const id of sectionIds) {
      const section = document.getElementById(id);
      if (!section) {
        problems.push(`${id}: missing section`);
        continue;
      }
      section.scrollIntoView({ block: "start" });
      const labelledBy = section.getAttribute("aria-labelledby");
      const heading = labelledBy ? document.getElementById(labelledBy) : null;
      if (!heading) {
        problems.push(`${id}: missing labelled heading`);
        continue;
      }
      const top = heading.getBoundingClientRect().top;
      if (top < headerBottom - 1) {
        problems.push(`${id}: heading hidden under header`);
      }
    }

    window.scrollTo(0, 0);
    return problems;
  }, SECTION_IDS);

  check("anchor targets clear the sticky header", overlap.length === 0, overlap.join(", "));
}

async function runResponsiveChecks(browser, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(`PAGEERROR: ${error.message}`));

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  const metrics = await collectMetrics(page);
  const label = `${viewport.width}px`;

  check(`${label} has no horizontal overflow`, !metrics.horizontalOverflow, `scrollWidth ${metrics.scrollWidth} > ${metrics.viewportWidth}`);
  check(`${label} has exactly one h1`, metrics.h1Count === 1, `found ${metrics.h1Count}`);
  check(`${label} has header/main/footer landmarks`, metrics.landmarks.header && metrics.landmarks.main && metrics.landmarks.footer);
  check(`${label} has labelled navigation`, metrics.landmarks.nav > 0);
  check(`${label} headings do not overflow`, metrics.headingOverflow.length === 0, metrics.headingOverflow.join(" | "));
  check(`${label} tap targets are at least 40px`, metrics.smallTargets.length === 0, JSON.stringify(metrics.smallTargets));
  check(`${label} hero copy is visible on load`, metrics.heroOpacity === "1", `opacity ${metrics.heroOpacity}`);

  await checkHeadingOrder(page);
  await checkStickyHeader(page);

  if (viewport.width === 360 || viewport.width === 390) {
    await page.evaluate(() =>
      document.querySelector("#demo")?.scrollIntoView({ block: "start" }),
    );
    await page.waitForTimeout(900);
    const demo = await page.evaluate(() => {
      const panel = document.querySelector("#demo-panel");
      const input = panel?.querySelector('input[aria-label^="Mock chat input"]');
      const tablist = document.querySelector(
        '[role="tablist"][aria-label="Demo examples"]',
      );
      const tabs = tablist
        ? [...tablist.querySelectorAll('[role="tab"]')]
        : [];
      const inputRect = input?.getBoundingClientRect();
      const panelRect = panel?.getBoundingClientRect();
      return {
        hasPanel: Boolean(panel),
        tabCount: tabs.length,
        selectedCount: tabs.filter(
          (tab) => tab.getAttribute("aria-selected") === "true",
        ).length,
        inputVisible: Boolean(
          inputRect &&
            panelRect &&
            inputRect.top >= panelRect.top &&
            inputRect.bottom <= panelRect.bottom + 1 &&
            inputRect.width > 0 &&
            inputRect.height > 0,
        ),
      };
    });
    check(
      "demo uses tab semantics with one selected tab",
      demo.hasPanel && demo.tabCount === 3 && demo.selectedCount === 1,
      JSON.stringify(demo),
    );
    check(
      "demo input stays visible without inner scrolling",
      demo.inputVisible,
    );
  }

  await scrollThrough(page);

  const revealed = await page.evaluate(() =>
    [...document.querySelectorAll("#features a, #templates article, #pricing article")]
      .filter((el) => {
        const style = getComputedStyle(el);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          el.getBoundingClientRect().width > 2
        );
      })
      .every((el) => {
        const wrapper = el.parentElement;
        return !wrapper || getComputedStyle(wrapper).opacity === "1";
      }),
  );
  check(`${label} reveals settle to visible`, revealed);

  await page.screenshot({
    path: path.join(OUT_DIR, `landing-${viewport.width}.png`),
    fullPage: true,
  });

  check(`${label} has no console errors`, errors.length === 0, errors.join(" | "));

  await context.close();
}

async function runReducedMotion(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  const state = await page.evaluate(() => ({
    running: document
      .getAnimations()
      .filter((animation) => {
        if (animation.playState !== "running") return false;
        // The reduced-motion switch collapses transitions to 0.01ms. Those
        // are effectively instant and can be caught mid-frame by this check,
        // so only flag animations with real duration.
        const duration = animation.effect?.getComputedTiming?.().duration;
        return typeof duration === "number" && duration > 1;
      })
      .map((animation) => animation.animationName ?? animation.transitionProperty ?? "unknown"),
    demoLabel: [...document.querySelectorAll("span")].some(
      (el) => el.textContent?.trim() === "Static demo",
    ),
    pauseButton: [...document.querySelectorAll("button")].some((el) =>
      el.getAttribute("aria-label")?.toLowerCase().includes("pause the demo"),
    ),
    featureOpacity: (() => {
      const card = document.querySelector("#features a");
      return card ? getComputedStyle(card.parentElement).opacity : null;
    })(),
  }));

  check("reduced motion stops running animations", state.running.length === 0, state.running.join(", "));
  check("reduced motion keeps content visible", state.featureOpacity === "1", `opacity ${state.featureOpacity}`);
  check("reduced motion demo is static", state.demoLabel && !state.pauseButton);
  check("reduced motion has no console errors", errors.length === 0, errors.join(" | "));

  await scrollThrough(page);
  await page.screenshot({
    path: path.join(OUT_DIR, "landing-reduced-1440.png"),
    fullPage: true,
  });
  await context.close();
}

async function runNoJs(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);

  const state = await page.evaluate(() => {
    const visible = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return "missing";
      const style = getComputedStyle(el);
      return `${style.opacity}/${style.visibility}/${style.display}`;
    };
    return {
      h1: visible("h1"),
      heroCopy: visible("#hero-heading ~ p"),
      heroCta: visible('a[href="/studio"]'),
      featureHeading: visible("#features-heading"),
      featureCard: visible("#features a"),
      pricingHeading: visible("#pricing-heading"),
      faqSummary: visible("#faq summary"),
      footer: visible("footer"),
    };
  });

  const allVisible = Object.values(state).every(
    (value) => value !== "missing" && !value.startsWith("0/") && !value.includes("/hidden/") && !value.endsWith("/none"),
  );
  check("no-JS core copy and links render", allVisible, JSON.stringify(state));

  await page.screenshot({
    path: path.join(OUT_DIR, "landing-nojs-1440.png"),
    fullPage: true,
  });
  await context.close();
}

async function runMobileMenu(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);

  const toggle = page.locator('button[aria-controls="mobile-menu"]');
  await toggle.click();
  await page.waitForTimeout(200);

  check("mobile menu expands", (await toggle.getAttribute("aria-expanded")) === "true");
  check(
    "mobile menu removes inert",
    (await page.locator("#mobile-menu").getAttribute("inert")) === null,
  );
  check(
    "mobile menu moves focus to first link",
    await page.evaluate(() => {
      const first = document.querySelector("#mobile-menu a[href]");
      return document.activeElement === first;
    }),
  );
  check(
    "mobile menu locks page scroll",
    (await page.evaluate(() => getComputedStyle(document.body).overflow)) === "hidden",
  );
  check(
    "mobile menu makes page landmarks inert",
    await page.evaluate(
      () =>
        document.querySelector("main")?.hasAttribute("inert") === true &&
        document.querySelector("footer")?.hasAttribute("inert") === true,
    ),
  );

  // Tab through more than the number of focusable items; focus must stay in
  // the toggle + panel loop.
  const focusableCount = await page.evaluate(() => {
    const panel = document.querySelector("#mobile-menu");
    const toggleButton = document.querySelector('button[aria-controls="mobile-menu"]');
    if (!panel || !toggleButton) return 0;
    return [toggleButton, ...panel.querySelectorAll("a[href], button:not([disabled])")].filter(
      (el) => el.offsetParent !== null,
    ).length;
  });

  let trapped = focusableCount > 0;
  for (let i = 0; i < focusableCount + 2; i += 1) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => {
      const panel = document.querySelector("#mobile-menu");
      const toggleButton = document.querySelector('button[aria-controls="mobile-menu"]');
      const active = document.activeElement;
      return Boolean(
        active &&
          (active === toggleButton || (panel && panel.contains(active))),
      );
    });
    if (!inside) trapped = false;
  }
  check("mobile menu keeps keyboard focus inside", trapped);

  // Shift+Tab from the toggle wraps to the last link in the panel.
  await page.evaluate(() =>
    document.querySelector('button[aria-controls="mobile-menu"]')?.focus(),
  );
  await page.keyboard.press("Shift+Tab");
  check(
    "Shift+Tab wraps to the last menu link",
    await page.evaluate(() => {
      const panel = document.querySelector("#mobile-menu");
      const links = panel ? [...panel.querySelectorAll("a[href]")] : [];
      return document.activeElement === links[links.length - 1];
    }),
  );

  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("Escape closes the mobile menu", (await toggle.getAttribute("aria-expanded")) === "false");
  check(
    "Escape restores focus to the toggle",
    await page.evaluate(() => document.activeElement === document.querySelector('button[aria-controls="mobile-menu"]')),
  );
  check(
    "closed mobile menu is inert",
    (await page.locator("#mobile-menu").getAttribute("inert")) !== null,
  );
  check(
    "closing the menu restores page landmarks",
    await page.evaluate(
      () =>
        !document.querySelector("main")?.hasAttribute("inert") &&
        !document.querySelector("footer")?.hasAttribute("inert"),
    ),
  );

  await context.close();
}

const browser = await chromium.launch({ headless: true });

try {
  for (const viewport of VIEWPORTS) {
    await runResponsiveChecks(browser, viewport);
  }
  await runReducedMotion(browser);
  await runNoJs(browser);
  await runMobileMenu(browser);
} finally {
  await browser.close();
}

console.log(`\n${checks - failures.length}/${checks} checks passed.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} failure(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
