#!/usr/bin/env node
// Browser leg of the Phase 5.5 guest journey (Playwright + Edge).
//
// Verifies in a real browser against a LOCAL dev server:
//   new visitor -> guest identity -> 2,500 credits shown -> survives reload ->
//   "Save Studio" signup prompt -> signup in the same session -> 7,500 shown.
//
// The created account is removed from the local D1 database afterwards.
// Never point this at production: it refuses non-local URLs and only deletes
// the account it created (looked up by its unique email).
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { chromium } from "playwright";
import {
  DEFAULT_BASE_URL,
  assertLocalBase,
  cleanupUserData,
  createChecker,
  findUserIdsByEmail,
  getUser,
  openLocalDb,
} from "./lib/e2e-harness.mjs";

const BASE_URL = assertLocalBase(process.env.BASE_URL ?? DEFAULT_BASE_URL);
const OUT_DIR = join(process.cwd(), "qa-artifacts", "guest-journey");
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `qa.browser.${runId}@example.com`;
const password = `Qa-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}!`;
const name = "QA Browser Student";

const { check, items, failures } = createChecker();
const results = { runId, baseUrl: BASE_URL, startedAt: new Date().toISOString(), checks: items };

const db = openLocalDb();
const startedAtMs = Date.now();
let browser;
let context;
const userIds = new Set();
// Session tokens issued at any point during the run. The Studio can create
// more than one guest identity (e.g. React StrictMode double-invokes effects in
// dev), and only the last cookie survives in the browser, so collect them all
// from the Set-Cookie headers to clean up every account the run created.
const issuedSessionTokens = new Set();
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  context.on("response", (response) => {
    // Playwright joins repeated Set-Cookie headers with "\n".
    const raw = response.headers()["set-cookie"];
    if (!raw) return;
    for (const cookie of raw.split("\n")) {
      const pair = cookie.split(";")[0];
      const index = pair.indexOf("=");
      if (index <= 0) continue;
      const cookieName = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if ((cookieName === "wd_guest" || cookieName === "wd_session") && value) {
        issuedSessionTokens.add(value);
      }
    }
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto(`${BASE_URL}/studio`, { waitUntil: "domcontentloaded", timeout: 60_000 });

  // Guest identity is created on first load and the pill shows 2,500.
  const guestPill = page.locator('[aria-label*="guest credits remaining"]');
  await guestPill.waitFor({ timeout: 60_000 });
  const guestLabel = await guestPill.getAttribute("aria-label");
  check("b1. new visitor becomes a guest with 2,500 credits in the Studio", /2500/.test(guestLabel ?? ""), guestLabel);

  // Refresh: the guest cookie persists the same balance.
  await page.reload({ waitUntil: "domcontentloaded" });
  await guestPill.waitFor({ timeout: 60_000 });
  const guestLabelAfterReload = await guestPill.getAttribute("aria-label");
  check("b2. guest balance persists after refresh", /2500/.test(guestLabelAfterReload ?? ""), guestLabelAfterReload);

  // Signup prompt from the guest banner.
  await page.getByRole("button", { name: "Save Studio" }).first().click();
  await page.getByRole("heading", { name: "Guest workspace" }).waitFor({ timeout: 30_000 });
  check("b3. signup prompt appears for the guest", true);

  // Sign up in the same browser session.
  await page.getByPlaceholder("Aarav Sharma").fill(name);
  await page.getByPlaceholder("you@college.edu").fill(email);
  await page.getByPlaceholder("Create a password").fill(password);
  await page.getByRole("button", { name: /Create free account/ }).click();

  const accountPill = page.locator('[aria-label*="credits remaining. View credits"]');
  await accountPill.waitFor({ timeout: 60_000 });
  const accountLabel = await accountPill.getAttribute("aria-label");
  check("b4. signup in the same session shows the 7,500 account balance", /7500/.test(accountLabel ?? ""), accountLabel);
  check("b5. guest credit pill is gone after conversion", (await guestPill.count()) === 0);
  check("b6. no page exceptions during the journey", pageErrors.length === 0, pageErrors);

  await page.screenshot({ path: join(OUT_DIR, `journey-${runId}.png`), fullPage: true });
} catch (error) {
  check("browser journey completed without an unexpected exception", false, String(error?.stack ?? error));
} finally {
  // Collect every account this run created: the signed-up account by email,
  // and every guest/session identity issued during the run (hashed like the
  // server does before storing them).
  for (const id of findUserIdsByEmail(db, email)) userIds.add(id);
  for (const cookie of (await context?.cookies().catch(() => [])) ?? []) {
    if (cookie.name === "wd_guest" || cookie.name === "wd_session") {
      issuedSessionTokens.add(cookie.value);
    }
  }
  for (const token of issuedSessionTokens) {
    const sessionId = createHash("sha256").update(token).digest("hex");
    const row = db.prepare("select user_id from sessions where id = ?").get(sessionId);
    if (row) userIds.add(row.user_id);
  }
  // The Studio can race two guest creations on first load (React StrictMode
  // double-invokes effects in dev) and the browser keeps only one cookie.
  // Every guest created during this run is throwaway test data in the local DB.
  for (const row of db
    .prepare("select id from users where is_guest = 1 and created_at >= ?")
    .all(startedAtMs - 5_000)) {
    userIds.add(row.id);
  }
  if (browser) await browser.close().catch(() => {});
  cleanupUserData(db, [...userIds]);
  check("b7. isolated browser test accounts are cleaned up", [...userIds].every((id) => !getUser(db, id)), { created: userIds.size, sessionTokensSeen: issuedSessionTokens.size });

  results.finishedAt = new Date().toISOString();
  results.failed = failures();
  results.passed = items.length - results.failed;
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, "browser-results.json"), JSON.stringify(results, null, 2));
  console.log(`\n=== GUEST JOURNEY (BROWSER): ${results.passed}/${items.length} checks passed, ${results.failed} failed ===`);
  db.close();
  process.exitCode = results.failed === 0 ? 0 : 1;
}
