// Shared helpers for the WriteDown end-to-end harnesses.
//
// These harnesses run against a LOCAL dev server and the LOCAL D1 database
// only. They never touch production: `assertLocalBase` refuses any non-local
// URL, and every database mutation is scoped to rows created by the run
// (tracked by id and removed again in `cleanupUserData`).
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const DEFAULT_BASE_URL = "http://localhost:3000";

export function assertLocalBase(baseUrl) {
  if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseUrl)) {
    throw new Error(
      `Refusing to run against "${baseUrl}". This harness only runs against a local dev server (http://localhost:3000).`
    );
  }
  return baseUrl;
}

/** Cookie jar: keeps guest and session cookies like a browser would. */
export function makeJar(initial = {}) {
  const cookies = new Map(Object.entries(initial));
  return {
    apply(headers) {
      let setCookies = [];
      if (typeof headers.getSetCookie === "function") {
        try {
          setCookies = headers.getSetCookie();
        } catch {
          setCookies = [];
        }
      }
      if (!setCookies.length) {
        const raw = headers.get("set-cookie");
        if (raw) setCookies = [raw];
      }
      for (const cookie of setCookies) {
        const pair = cookie.split(";")[0];
        const index = pair.indexOf("=");
        if (index <= 0) continue;
        const name = pair.slice(0, index).trim();
        const value = pair.slice(index + 1).trim();
        if (!value || /expires=thu, 01 jan 1970/i.test(cookie)) cookies.delete(name);
        else cookies.set(name, value);
      }
    },
    get(name) {
      return cookies.get(name);
    },
    header() {
      return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    names() {
      return [...cookies.keys()];
    },
  };
}

export function jsonBody(response) {
  const text = response.text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** JSON API call with cookie handling, mirroring the browser's fetch. */
export async function api(jar, path, { baseUrl = DEFAULT_BASE_URL, method = "GET", body, timeoutMs = 180_000 } = {}) {
  const headers = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  const cookie = jar.header();
  if (cookie) headers.cookie = cookie;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(baseUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual",
      signal: controller.signal,
    });
    jar.apply(response.headers);
    const text = await response.text();
    let data = text;
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("json")) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { status: response.status, ok: response.ok, data, text, headers: response.headers };
  } catch (error) {
    return {
      status: 0,
      ok: false,
      data: null,
      text: "",
      headers: null,
      error: String(error?.message ?? error),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Opens the local Wrangler/Miniflare D1 sqlite file used by `next dev`. */
export function openLocalDb(root = process.cwd()) {
  const directory = join(root, ".wrangler", "state", "v3", "d1", "miniflare-D1DatabaseObject");
  const file = readdirSync(directory).find(
    (name) => name.endsWith(".sqlite") && !name.startsWith("metadata")
  );
  if (!file) {
    throw new Error("Local D1 database not found. Run the dev server (or `npm run db:migrate:local`) first.");
  }
  const db = new DatabaseSync(join(directory, file));
  db.exec("PRAGMA busy_timeout = 10000");
  return db;
}

export function getUser(db, id) {
  return db.prepare("select * from users where id = ?").get(id) ?? null;
}

export function getCredits(db, id) {
  return getUser(db, id)?.credits ?? null;
}

export function listTransactions(db, userId) {
  return db
    .prepare("select * from credit_transactions where user_id = ? order by created_at asc, rowid asc")
    .all(userId);
}

export function transactionSum(db, userId) {
  return listTransactions(db, userId).reduce((sum, row) => sum + row.amount, 0);
}

export function countRows(db, table) {
  return db.prepare(`select count(*) as n from ${table}`).get().n;
}

export function findUserIdsByEmail(db, email) {
  return db.prepare("select id from users where email = ?").all(email).map((row) => row.id);
}

/**
 * Removes every row belonging to the given users. Only ids collected by the
 * current run are passed in, so real/local accounts are never touched.
 */
export function cleanupUserData(db, userIds) {
  for (const id of new Set(userIds)) {
    const agentIds = db.prepare("select id from agents where owner_id = ?").all(id).map((row) => row.id);
    for (const agentId of agentIds) {
      db.prepare("delete from messages where agent_id = ?").run(agentId);
      db.prepare("delete from uploads where agent_id = ?").run(agentId);
    }
    db.prepare("delete from agents where owner_id = ?").run(id);
    db.prepare("delete from credit_transactions where user_id = ?").run(id);
    db.prepare("delete from sessions where user_id = ?").run(id);
    db.prepare("delete from users where id = ?").run(id);
  }
}

/** Records PASS/FAIL checks and keeps going, so one failure does not hide the rest. */
export function createChecker() {
  const items = [];
  const check = (name, pass, detail) => {
    const ok = Boolean(pass);
    const entry = { name, pass: ok, detail: detail ?? null };
    items.push(entry);
    const suffix =
      detail === undefined || detail === null
        ? ""
        : `  -> ${typeof detail === "string" ? detail : JSON.stringify(detail)}`;
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}${suffix}`);
    return ok;
  };
  return {
    items,
    check,
    failures: () => items.filter((item) => !item.pass).length,
  };
}
