#!/usr/bin/env node
// End-to-end guest journey validation for WriteDown (Phase 5.5).
//
// Runs the full guest -> account journey against a LOCAL dev server and the
// LOCAL D1 database, checking HTTP responses, database balances, ledger
// transactions and workspace ownership. Every account it creates is removed
// again afterwards, so it never touches real user data.
//
// Usage:
//   1. npm run dev            (in another terminal)
//   2. npm run qa:guest-journey
//
// Env: BASE_URL (default http://localhost:3000), must stay local.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_BASE_URL,
  api,
  assertLocalBase,
  cleanupUserData,
  countRows,
  createChecker,
  getCredits,
  getUser,
  listTransactions,
  makeJar,
  openLocalDb,
  transactionSum,
} from "./lib/e2e-harness.mjs";

const BASE_URL = assertLocalBase(process.env.BASE_URL ?? DEFAULT_BASE_URL);
const OUT_DIR = join(process.cwd(), "qa-artifacts", "guest-journey");
const GUEST_STARTER = 2_500;
const STARTER = 7_500;

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `qa.journey.${runId}@example.com`;
const password = `Qa-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}!`;
const name = "QA Journey Student";

const { check, items, failures } = createChecker();
const db = openLocalDb();
const createdUserIds = new Set();
const results = { runId, baseUrl: BASE_URL, startedAt: new Date().toISOString(), checks: items };

const trackUser = (id) => {
  if (id) createdUserIds.add(id);
  return id;
};

const chatAgent = {
  id: crypto.randomUUID(),
  name: "Journey Study Assistant",
  emoji: "\u{1F9EA}",
  tagline: "Minimal agent for the guest journey check",
  instructions:
    "You are a concise study assistant. Answer in one short sentence and never use tools.",
  skills: ["chat"],
  theme: "midnight",
  createdAt: Date.now(),
};

const guestPayload = (agent, message) => ({
  agent,
  history: [],
  uploads: [],
  message,
});

function shortfall(response) {
  return {
    status: response.status,
    code: response.data?.code ?? null,
    error: response.data?.error ?? null,
    credit: response.data?.credit ?? null,
  };
}

let guestJar;
let guestId;
let registeredId;
let remainingBeforeSignup;
let guestToken;

try {
  // -------------------------------------------------------------------------
  // 1. A new visitor opens WriteDown -> guest identity + 2,500 credits
  // -------------------------------------------------------------------------
  guestJar = makeJar();
  const created = await api(guestJar, "/api/guest/session", { baseUrl: BASE_URL, method: "POST" });
  guestId = trackUser(created.data?.guest?.id);
  check("1. guest identity is created", created.status === 200 && Boolean(guestId), { status: created.status, guestId });
  check("2. guest receives exactly 2,500 credits", created.data?.credits === GUEST_STARTER, created.data?.credits);
  check("2b. starter allowance is advertised as 2,500", created.data?.starterAllowance === GUEST_STARTER, created.data?.starterAllowance);

  const guestRow = getUser(db, guestId);
  check("2c. database stores the guest with 2,500 credits", guestRow?.is_guest === 1 && guestRow?.credits === GUEST_STARTER, {
    isGuest: guestRow?.is_guest,
    credits: guestRow?.credits,
  });
  const starterLedger = listTransactions(db, guestId).filter((tx) => tx.idempotency_key === `starter:${guestId}`);
  check("2d. ledger has exactly one 2,500 starter grant", starterLedger.length === 1 && starterLedger[0].amount === GUEST_STARTER, starterLedger.map((tx) => tx.amount));

  // "Refresh": a second read with the same cookie returns the same identity.
  const refreshed = await api(guestJar, "/api/guest/session", { baseUrl: BASE_URL });
  check("3. guest balance persists after page refresh", refreshed.status === 200 && refreshed.data?.guest?.id === guestId && refreshed.data?.credits === GUEST_STARTER, {
    status: refreshed.status,
    credits: refreshed.data?.credits,
  });

  // -------------------------------------------------------------------------
  // 2. Guest creates an agent without spending credits
  // -------------------------------------------------------------------------
  const beforeDesign = getCredits(db, guestId);
  const design = await api(guestJar, "/api/guest/design", {
    baseUrl: BASE_URL,
    method: "POST",
    body: { description: "A short study agent that explains science concepts in one sentence." },
  });
  const guestAgent = design.data?.agent;
  check("4. guest creates an agent", design.status === 200 && Boolean(guestAgent?.id), { status: design.status, error: design.data?.error });
  check("5. agent creation is free (balance unchanged)", getCredits(db, guestId) === beforeDesign, { before: beforeDesign, after: getCredits(db, guestId) });
  check("5b. no ledger entry for agent creation", listTransactions(db, guestId).filter((tx) => tx.type === "deduct").length === 0);

  // -------------------------------------------------------------------------
  // 3. Guest executes an AI task -> correct deduction -> Studio balance
  // -------------------------------------------------------------------------
  const executionsBefore = countRows(db, "ai_executions");
  const beforeChat = getCredits(db, guestId);
  const chat = await api(guestJar, `/api/guest/chat/${chatAgent.id}`, {
    baseUrl: BASE_URL,
    method: "POST",
    body: guestPayload(chatAgent, "Reply with the single word: ready"),
  });
  const charge = chat.data?.credit;
  check("6. guest AI task executes", chat.status === 200 && typeof chat.data?.reply === "string" && chat.data.reply.length > 0, { status: chat.status, error: chat.data?.error });
  check("7. the task is charged", charge?.status === "charged" && typeof charge?.charged === "number" && charge.charged > 0, charge);
  check("7b. balance decreased by the measured amount", typeof charge?.balanceAfter === "number" && charge.balanceAfter < beforeChat && charge.balanceAfter > 0, {
    before: beforeChat,
    after: charge?.balanceAfter,
  });

  const afterChat = getCredits(db, guestId);
  check("7c. database balance matches the response", afterChat === charge?.balanceAfter, { db: afterChat, response: charge?.balanceAfter });
  const deducts = listTransactions(db, guestId).filter((tx) => tx.type === "deduct");
  check("7d. ledger records one deduction with balance_after", deducts.length === 1 && deducts[0].balance_after === afterChat && deducts[0].amount === afterChat - beforeChat, deducts.map((tx) => ({ amount: tx.amount, balanceAfter: tx.balance_after })));
  check("7e. execution was recorded", countRows(db, "ai_executions") === executionsBefore + 1);

  const studioBalance = await api(guestJar, "/api/guest/credits", { baseUrl: BASE_URL });
  check("8. updated balance appears in the Studio", studioBalance.status === 200 && studioBalance.data?.credits === afterChat, {
    status: studioBalance.status,
    credits: studioBalance.data?.credits,
    db: afterChat,
  });

  // -------------------------------------------------------------------------
  // 4. Insufficient credits: blocked before Gemini, no deduction
  // -------------------------------------------------------------------------
  const savedBalance = getCredits(db, guestId);
  db.prepare("update users set credits = 1 where id = ?").run(guestId);
  const executionsBeforeBlock = countRows(db, "ai_executions");
  const ledgerBeforeBlock = countRows(db, "credit_transactions");
  const blocked = await api(guestJar, `/api/guest/chat/${chatAgent.id}`, {
    baseUrl: BASE_URL,
    method: "POST",
    body: guestPayload(chatAgent, "This task must never reach Gemini."),
  });
  const executionsAfterBlock = countRows(db, "ai_executions");
  check("9. task without sufficient credits is rejected", blocked.status === 402 && blocked.data?.code === "INSUFFICIENT_CREDITS", shortfall(blocked));
  check("10. execution is blocked before Gemini is called", executionsAfterBlock === executionsBeforeBlock, { before: executionsBeforeBlock, after: executionsAfterBlock });
  check("10b. blocked task does not deduct credits", countRows(db, "credit_transactions") === ledgerBeforeBlock && getCredits(db, guestId) === 1);
  db.prepare("update users set credits = ? where id = ?").run(savedBalance, guestId);

  // -------------------------------------------------------------------------
  // 5. Signup prompt -> same session signs up -> 7,500 with preserved credits
  // -------------------------------------------------------------------------
  remainingBeforeSignup = getCredits(db, guestId);
  guestToken = guestJar.get("wd_guest");
  check("11. signup is offered from the guest session", Boolean(guestToken) && Boolean(email) && Boolean(password));

  const signup = await api(guestJar, "/api/auth/signup", {
    baseUrl: BASE_URL,
    method: "POST",
    body: { name, email, password },
  });
  registeredId = signup.data?.user?.id;
  check("12. guest signs up using the same session", signup.status === 200 && registeredId === guestId, { status: signup.status, userId: registeredId, guestId });
  check("13. visitor becomes an authenticated user", signup.data?.user?.guest === false && guestJar.names().includes("wd_session"), {
    guest: signup.data?.user?.guest,
    cookies: guestJar.names(),
  });

  const registeredRow = getUser(db, registeredId);
  check("14. remaining credits are preserved and topped up to exactly 7,500", registeredRow?.credits === STARTER && signup.data?.user?.credits === STARTER, {
    db: registeredRow?.credits,
    response: signup.data?.user?.credits,
    remainingBeforeSignup,
  });
  const topUps = listTransactions(db, registeredId).filter((tx) => tx.idempotency_key === `topup_guest_${registeredId}`);
  check("14b. ledger records exactly one top-up of the shortfall", topUps.length === 1 && topUps[0].amount === STARTER - remainingBeforeSignup && topUps[0].balance_after === STARTER, topUps.map((tx) => ({ amount: tx.amount, balanceAfter: tx.balance_after })));
  check("14c. account is no longer a guest", registeredRow?.is_guest === 0 && registeredRow?.guest_ip_hash === null, { isGuest: registeredRow?.is_guest });

  // -------------------------------------------------------------------------
  // 6. Workspace migration: agents, messages, uploads -> registered account
  // -------------------------------------------------------------------------
  const guestMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: "Guest message kept across signup",
    artifacts: [],
    createdAt: Date.now(),
  };
  const guestUpload = {
    id: crypto.randomUUID(),
    filename: "guest-notes.txt",
    createdAt: Date.now(),
    charCount: 21,
    agentId: guestAgent.id,
    agentName: guestAgent.name,
    content: "Notes uploaded as a guest",
  };
  const migrationPayload = {
    agents: [guestAgent],
    messages: { [guestAgent.id]: [guestMessage] },
    uploads: { [guestAgent.id]: [guestUpload] },
  };

  const migrate1 = await api(guestJar, "/api/auth/migrate", { baseUrl: BASE_URL, method: "POST", body: migrationPayload });
  const migratedAgentId = migrate1.data?.agents?.[0]?.id;
  check("15. guest workspace migrates to the registered account", migrate1.status === 200 && Boolean(migratedAgentId), { status: migrate1.status, error: migrate1.data?.error });

  const ownedAgents = () => db.prepare("select id from agents where owner_id = ?").all(registeredId).map((row) => row.id);
  const messageCount = () => db.prepare("select count(*) as n from messages where agent_id = ?").get(migratedAgentId).n;
  const uploadCount = () => db.prepare("select count(*) as n from uploads where agent_id = ?").get(migratedAgentId).n;
  check("15b. migrated agent belongs to the registered user", ownedAgents().includes(migratedAgentId), ownedAgents());
  check("15c. migrated message and upload are attached to it", messageCount() === 1 && uploadCount() === 1, { messages: messageCount(), uploads: uploadCount() });

  // Repeated migration (interrupted signup / duplicated request) must not duplicate.
  const agentsBeforeRepeat = ownedAgents().length;
  const migrate2 = await api(guestJar, "/api/auth/migrate", { baseUrl: BASE_URL, method: "POST", body: migrationPayload });
  check("16. repeated migration is idempotent", migrate2.status === 200 && migrate2.data?.agents?.[0]?.id === migratedAgentId && ownedAgents().length === agentsBeforeRepeat && messageCount() === 1 && uploadCount() === 1, {
    status: migrate2.status,
    agentsBefore: agentsBeforeRepeat,
    agentsAfter: ownedAgents().length,
    messages: messageCount(),
    uploads: uploadCount(),
  });

  // -------------------------------------------------------------------------
  // 7. Guest endpoints stop working after conversion
  // -------------------------------------------------------------------------
  const guestSessionAfter = await api(guestJar, "/api/guest/session", { baseUrl: BASE_URL });
  const guestCreditsAfter = await api(guestJar, "/api/guest/credits", { baseUrl: BASE_URL });
  const guestDesignAfter = await api(guestJar, "/api/guest/design", { baseUrl: BASE_URL, method: "POST", body: { description: "This must not work after signup." } });
  const guestChatAfter = await api(guestJar, `/api/guest/chat/${chatAgent.id}`, { baseUrl: BASE_URL, method: "POST", body: guestPayload(chatAgent, "This must not work after signup.") });
  check("17. guest endpoints reject the converted session", [guestSessionAfter, guestCreditsAfter, guestDesignAfter, guestChatAfter].every((response) => response.status === 401), {
    session: guestSessionAfter.status,
    credits: guestCreditsAfter.status,
    design: guestDesignAfter.status,
    chat: guestChatAfter.status,
  });

  // -------------------------------------------------------------------------
  // 8. Repeated signup with the leftover guest cookie (interrupted retry)
  // -------------------------------------------------------------------------
  const retryJar = makeJar({ wd_guest: guestToken });
  const retrySame = await api(retryJar, "/api/auth/signup", { baseUrl: BASE_URL, method: "POST", body: { name, email, password } });
  check("18. retrying signup with the same guest cookie does not duplicate credits", retrySame.status === 200 && retrySame.data?.user?.id === registeredId && getUser(db, registeredId)?.credits === STARTER && listTransactions(db, registeredId).filter((tx) => tx.idempotency_key === `topup_guest_${registeredId}`).length === 1, {
    status: retrySame.status,
    credits: getUser(db, registeredId)?.credits,
    topUps: listTransactions(db, registeredId).filter((tx) => tx.idempotency_key === `topup_guest_${registeredId}`).length,
  });

  const otherEmail = `qa.journey.other.${runId}@example.com`;
  const retryDifferentJar = makeJar({ wd_guest: guestToken });
  const retryDifferent = await api(retryDifferentJar, "/api/auth/signup", { baseUrl: BASE_URL, method: "POST", body: { name, email: otherEmail, password } });
  const otherId = trackUser(retryDifferent.data?.user?.id);
  check("18b. reusing a consumed guest cookie for another email never reuses the account", retryDifferent.status === 200 && otherId !== registeredId && getUser(db, registeredId)?.credits === STARTER, {
    status: retryDifferent.status,
    originalCredits: getUser(db, registeredId)?.credits,
    newUserId: otherId,
  });

  // -------------------------------------------------------------------------
  // 9. Duplicate signup email keeps the guest intact
  // -------------------------------------------------------------------------
  const dupJar = makeJar();
  const dupGuest = await api(dupJar, "/api/guest/session", { baseUrl: BASE_URL, method: "POST" });
  const dupGuestId = trackUser(dupGuest.data?.guest?.id);
  const dupCreditsBefore = getCredits(db, dupGuestId);
  const dupSignup = await api(dupJar, "/api/auth/signup", { baseUrl: BASE_URL, method: "POST", body: { name: "Duplicate", email, password } });
  check("19. duplicate signup email is rejected", dupSignup.status === 409, { status: dupSignup.status, error: dupSignup.data?.error });
  check("19b. the guest keeps its identity and credits after the rejection", getUser(db, dupGuestId)?.is_guest === 1 && getCredits(db, dupGuestId) === dupCreditsBefore && !listTransactions(db, dupGuestId).some((tx) => tx.type === "starter" && tx.idempotency_key.startsWith("topup_guest_")), {
    isGuest: getUser(db, dupGuestId)?.is_guest,
    credits: getCredits(db, dupGuestId),
  });

  // -------------------------------------------------------------------------
  // 10. Expired / invalid guest sessions; guest login is impossible
  // -------------------------------------------------------------------------
  const expiredJar = makeJar();
  const expiredGuest = await api(expiredJar, "/api/guest/session", { baseUrl: BASE_URL, method: "POST" });
  const expiredId = trackUser(expiredGuest.data?.guest?.id);
  db.prepare("update sessions set expires_at = ? where user_id = ?").run(Date.now() - 1_000, expiredId);
  const expiredSession = await api(expiredJar, "/api/guest/session", { baseUrl: BASE_URL });
  const expiredCredits = await api(expiredJar, "/api/guest/credits", { baseUrl: BASE_URL });
  check("20. expired guest session is rejected", expiredSession.status === 401 && expiredCredits.status === 401, {
    session: expiredSession.status,
    credits: expiredCredits.status,
  });

  const invalidJar = makeJar({ wd_guest: "not-a-real-guest-token" });
  const invalidSession = await api(invalidJar, "/api/guest/session", { baseUrl: BASE_URL });
  const invalidCredits = await api(invalidJar, "/api/guest/credits", { baseUrl: BASE_URL });
  check("21. invalid guest cookie is rejected", invalidSession.status === 401 && invalidCredits.status === 401, {
    session: invalidSession.status,
    credits: invalidCredits.status,
  });

  const guestLogin = await api(makeJar(), "/api/auth/login", { baseUrl: BASE_URL, method: "POST", body: { email: `guest-${dupGuestId}@guests.writedown.local`, password: "anything" } });
  check("21b. guest identities cannot sign in as regular users", guestLogin.status === 401, guestLogin.status);

  // -------------------------------------------------------------------------
  // 11. Existing authenticated user: logout/login, balance, no duplication
  // -------------------------------------------------------------------------
  const logout = await api(guestJar, "/api/auth/logout", { baseUrl: BASE_URL, method: "POST" });
  const loginJar = makeJar();
  const login = await api(loginJar, "/api/auth/login", { baseUrl: BASE_URL, method: "POST", body: { email, password } });
  check("22. existing authenticated user can log back in", logout.status === 200 && login.status === 200 && login.data?.user?.id === registeredId, {
    logout: logout.status,
    login: login.status,
  });

  const balanceAfterLogin = await api(loginJar, "/api/credits/balance", { baseUrl: BASE_URL });
  check("22b. credit balance survives logout/login unchanged", balanceAfterLogin.status === 200 && balanceAfterLogin.data?.credits === STARTER, {
    status: balanceAfterLogin.status,
    credits: balanceAfterLogin.data?.credits,
  });
  check("22c. no duplicate top-up or starter grant after re-login", getUser(db, registeredId)?.credits === STARTER && listTransactions(db, registeredId).filter((tx) => tx.type === "starter").length === 2, {
    credits: getUser(db, registeredId)?.credits,
    starterRows: listTransactions(db, registeredId).filter((tx) => tx.type === "starter").map((tx) => tx.amount),
  });
  const agentsAfterRelogin = await api(loginJar, "/api/agents", { baseUrl: BASE_URL });
  check("22d. workspace records are not duplicated after re-login", agentsAfterRelogin.status === 200 && agentsAfterRelogin.data?.agents?.length === ownedAgents().length, {
    api: agentsAfterRelogin.data?.agents?.length,
    db: ownedAgents().length,
  });

  // -------------------------------------------------------------------------
  // 12. Agent creation and editing stay free for authenticated users
  // -------------------------------------------------------------------------
  const balanceBeforeAgent = getCredits(db, registeredId);
  const newAgent = await api(loginJar, "/api/agents", {
    baseUrl: BASE_URL,
    method: "POST",
    body: { description: "A study agent that summarizes short notes into three bullet points." },
  });
  const newAgentId = newAgent.data?.agent?.id;
  check("23. authenticated agent creation succeeds", newAgent.status === 200 && Boolean(newAgentId), { status: newAgent.status, error: newAgent.data?.error });
  check("23b. agent creation is free", getCredits(db, registeredId) === balanceBeforeAgent, { before: balanceBeforeAgent, after: getCredits(db, registeredId) });

  const patched = await api(loginJar, `/api/agents/${newAgentId}`, { baseUrl: BASE_URL, method: "PATCH", body: { name: "Renamed Journey Agent" } });
  check("23c. agent editing is free", patched.status === 200 && patched.data?.agent?.name === "Renamed Journey Agent" && getCredits(db, registeredId) === balanceBeforeAgent, {
    status: patched.status,
    name: patched.data?.agent?.name,
    credits: getCredits(db, registeredId),
  });
  check("23d. no deduction was recorded for agent work", listTransactions(db, registeredId).filter((tx) => tx.type === "deduct").length === deducts.length, {
    before: deducts.length,
    after: listTransactions(db, registeredId).filter((tx) => tx.type === "deduct").length,
  });

  // -------------------------------------------------------------------------
  // 13. Guest creation IP limit (last: it fills the per-IP window)
  // -------------------------------------------------------------------------
  const limit = Number(process.env.GUEST_CREATION_LIMIT_PER_IP || 5);
  const windowHours = Number(process.env.GUEST_CREATION_WINDOW_HOURS || 24);
  const windowStart = Date.now() - windowHours * 60 * 60 * 1000;
  let recentGuests = db.prepare("select count(*) as n from users where is_guest = 1 and created_at > ?").get(windowStart).n;
  let createdForLimit = 0;
  let limitResponse = null;
  while (recentGuests < limit && createdForLimit < limit + 1) {
    const response = await api(makeJar(), "/api/guest/session", { baseUrl: BASE_URL, method: "POST" });
    trackUser(response.data?.guest?.id);
    if (response.status === 200) {
      recentGuests += 1;
      createdForLimit += 1;
    } else {
      limitResponse = response;
      break;
    }
  }
  if (!limitResponse) {
    limitResponse = await api(makeJar(), "/api/guest/session", { baseUrl: BASE_URL, method: "POST" });
    trackUser(limitResponse.data?.guest?.id);
  }
  check("24. guest creation IP limit is enforced", limitResponse.status === 429 && limitResponse.data?.code === "GUEST_CREATION_LIMIT", {
    status: limitResponse.status,
    code: limitResponse.data?.code,
    limit,
    createdForLimit,
    recentBefore: recentGuests - createdForLimit,
    retryAfter: limitResponse.headers?.get("retry-after") ?? null,
  });

  // -------------------------------------------------------------------------
  // 14. Final reconciliation: endpoint balance == ledger == users.credits
  // -------------------------------------------------------------------------
  const finalBalance = await api(loginJar, "/api/credits/balance", { baseUrl: BASE_URL });
  const finalTx = await api(loginJar, "/api/credits/transactions", { baseUrl: BASE_URL });
  const ledgerSum = transactionSum(db, registeredId);
  const apiStarterSum = (finalTx.data?.transactions ?? []).reduce((sum, tx) => sum + tx.amount, 0);
  check("25. balance, ledger and API reconcile", finalBalance.data?.credits === getUser(db, registeredId)?.credits && ledgerSum === getUser(db, registeredId)?.credits && apiStarterSum === ledgerSum, {
    apiBalance: finalBalance.data?.credits,
    dbBalance: getUser(db, registeredId)?.credits,
    ledgerSum,
    apiTransactionSum: apiStarterSum,
  });
} catch (error) {
  check("harness completed without an unexpected exception", false, String(error?.stack ?? error));
} finally {
  cleanupUserData(db, createdUserIds);
  const leftover = [...createdUserIds].filter((id) => getUser(db, id));
  check("26. isolated test data is cleaned up", leftover.length === 0, { users: createdUserIds.size, leftover });

  results.finishedAt = new Date().toISOString();
  results.failed = failures();
  results.passed = items.length - results.failed;
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, "results.json"), JSON.stringify(results, null, 2));

  console.log(`\n=== GUEST JOURNEY: ${results.passed}/${items.length} checks passed, ${results.failed} failed ===`);
  console.log(`run ${runId} against ${BASE_URL}; results: qa-artifacts/guest-journey/results.json`);
  db.close();
  process.exitCode = results.failed === 0 ? 0 : 1;
}
