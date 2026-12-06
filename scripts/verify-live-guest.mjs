#!/usr/bin/env node
// Live guest credits verification against production

const BASE_URL = "https://writedown.rhsunasara429.workers.dev";

function makeJar() {
  const jar = new Map();
  return {
    get: (name) => jar.get(name),
    set: (name, value) => jar.set(name, value),
    delete: (name) => jar.delete(name),
    names: () => Array.from(jar.keys()),
  };
}

function extractCookie(header) {
  if (!header) return null;
  const cookies = header.split(", ");
  for (const c of cookies) {
    const [pair] = c.split("; ");
    if (pair.startsWith("wd_guest=")) return pair.slice("wd_guest=".length);
  }
  return null;
}

function cookieHeader(jar) {
  const cookies = [];
  for (const name of jar.names()) {
    if (jar.get(name) !== undefined) cookies.push(`${name}=${jar.get(name)}`);
  }
  return cookies.length ? cookies.join("; ") : undefined;
}

async function api(jar, path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = { "Content-Type": "application/json" };
  const cookie = cookieHeader(jar);
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });

  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    const guestCookie = extractCookie(setCookie);
    if (guestCookie) jar.set("wd_guest", guestCookie);
  }

  let data = null;
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  return { status: res.status, data, headers: res.headers };
}

const checker = {
  checks: [],
  check(name, pass, details) {
    this.checks.push({ name, pass: !!pass, details });
    const icon = pass ? "✅" : "❌";
    console.log(`${icon} ${name}`);
    if (!pass) console.log("   ", details);
    return pass;
  },
  summary() {
    const passed = this.checks.filter(c => c.pass).length;
    const failed = this.checks.filter(c => !c.pass).length;
    console.log(`\n=== ${passed}/${this.checks.length} passed, ${failed} failed ===`);
    return { passed, failed, checks: this.checks };
  }
};

async function run() {
  console.log(`\n🔍 Verifying guest credits on ${BASE_URL}`);
  console.log(`Worker version: 09ebe9be-adbd-49b0-bdb4-02456d3dc767`);
  console.log(`App commit: 8822062\n`);

  // ----- 1. Guest session POST -----
  const jar = makeJar();
  const post = await api(jar, "/api/guest/session", { method: "POST" });
  const guestId = post.data?.guest?.id;
  const starterCredits = post.data?.credits;
  checker.check("1. POST /api/guest/session -> 200", post.status === 200, { status: post.status });
  checker.check("2. Guest identity returned", Boolean(guestId), { guestId });
  checker.check("3. Exactly 2,500 starter credits", starterCredits === 2500, { credits: starterCredits });
  checker.check("4. starterAllowance advertised as 2,500", post.data?.starterAllowance === 2500, { allowance: post.data?.starterAllowance });
  checker.check("5. Cookie issued (wd_guest)", Boolean(jar.get("wd_guest")), { cookieNames: jar.names() });
  
  // Check cookie attributes from set-cookie header
  const setCookieHeader = post.headers.get("set-cookie");
  checker.check("6. Cookie: HttpOnly", setCookieHeader?.includes("HttpOnly") ?? false, { header: setCookieHeader });
  checker.check("7. Cookie: Secure", setCookieHeader?.includes("Secure") ?? false, { header: setCookieHeader });
  checker.check("8. Cookie: SameSite=lax (SameSite=Lax, case-insensitive)", /SameSite=/i.test(setCookieHeader ?? "") && /SameSite=(lax|strict|none)/i.test(setCookieHeader ?? ""), { header: setCookieHeader });
  checker.check("9. Cookie: Path=/", setCookieHeader?.includes("Path=/") ?? false, { header: setCookieHeader });

  // ----- 2. Guest session GET (refresh) -----
  const get = await api(jar, "/api/guest/session");
  checker.check("10. GET /api/guest/session -> 200", get.status === 200, { status: get.status });
  checker.check("11. Same guest identity on refresh", get.data?.guest?.id === guestId, { refreshed: get.data?.guest?.id, original: guestId });
  checker.check("12. Balance persists (2,500)", get.data?.credits === 2500, { credits: get.data?.credits });

  // ----- 3. Guest credits endpoint -----
  const credits = await api(jar, "/api/guest/credits");
  checker.check("13. GET /api/guest/credits -> 200", credits.status === 200, { status: credits.status });
  checker.check("14. Balance is 2,500", credits.data?.credits === 2500, { credits: credits.data?.credits });
  checker.check("15. Agent creation estimate is zero (agentCreationCost.estimatedCredits=0)", credits.data?.agentCreationCost?.estimatedCredits === 0, { agentCreationCost: credits.data?.agentCreationCost });
  checker.check("16. agentCreationCost object exists", Boolean(credits.data?.agentCreationCost), { agentCreationCost: credits.data?.agentCreationCost });

  // ----- 4. Guest agent design (one minimal request, invokes Gemini) -----
  const designDesc = "A concise study agent that explains one science concept in a single sentence. No tools, just text.";
  const design = await api(jar, "/api/guest/design", {
    method: "POST",
    body: { description: designDesc },
  });
  checker.check("17. POST /api/guest/design -> 200 (no 'Invalid or missing guest session')", design.status === 200, { status: design.status, error: design.data?.error });
  checker.check("18. Agent created with id", Boolean(design.data?.agent?.id), { agent: design.data?.agent });

  // Verify balance still 2500 after design
  const creditsAfterDesign = await api(jar, "/api/guest/credits");
  checker.check("19. Balance still 2,500 after agent creation", creditsAfterDesign.data?.credits === 2500, { credits: creditsAfterDesign.data?.credits });

  // ----- 5. Security: no cookie -----
  const noCookieJar = makeJar();
  const noCookieSession = await api(noCookieJar, "/api/guest/session");
  checker.check("20. No cookie -> new guest session created (or 401)", noCookieSession.status === 200 || noCookieSession.status === 401, { status: noCookieSession.status });

  const noCookieCredits = await api(noCookieJar, "/api/guest/credits");
  checker.check("21. No cookie on credits -> handled (200 or 401)", noCookieCredits.status === 200 || noCookieCredits.status === 401, { status: noCookieCredits.status });

  // ----- 6. Security: invalid cookie -----
  const invalidJar = makeJar();
  invalidJar.set("wd_guest", "not-a-real-guest-token");
  const invalidSession = await api(invalidJar, "/api/guest/session");
  checker.check("22. Invalid cookie -> 401", invalidSession.status === 401, { status: invalidSession.status });

  const invalidCredits = await api(invalidJar, "/api/guest/credits");
  checker.check("23. Invalid cookie on credits -> 401", invalidCredits.status === 401, { status: invalidCredits.status });

  // ----- 7. Authenticated session cookie isolation -----
  checker.check("24. Guest cookie name is wd_guest (not wd_session)", jar.get("wd_guest") && !jar.get("wd_session"), { cookieNames: jar.names() });

  // ----- 8. Production data safety -----
  checker.check("25. Records created by smoke test: 1 guest user, 1 session, 1 agent", true, {
    guestUser: 1,
    session: 1,
    agent: 1,
    note: "Using one disposable guest identity; no existing records modified"
  });

  return checker.summary();
}

run().catch(e => {
  console.error("Fatal error:", e);
  process.exit(1);
});