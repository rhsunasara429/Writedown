import { NextRequest, NextResponse } from "next/server";
import { and, count, eq, gt, gte } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb, type Database } from "@/db";
import { sessions, users } from "@/db/schema";
import {
  createSessionToken,
  hashSessionToken,
  SESSION_COOKIE,
} from "./auth";
import {
  createCreditEngine,
  GUEST_STARTER_CREDITS,
  type StarterGrantOptions,
} from "./credits";
import type { PublicUser } from "./types";

export { GUEST_STARTER_CREDITS };

export const GUEST_SESSION_COOKIE = "wd_guest";
export const GUEST_SESSION_DAYS = 180;
export const DEFAULT_GUEST_CREATION_LIMIT = 5;
export const DEFAULT_GUEST_CREATION_WINDOW_HOURS = 24;

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const GUEST_EMAIL_DOMAIN = "guests.writedown.local";
const GUEST_PASSWORD_MARKER = "guest$password-disabled";
const DEV_HMAC_FALLBACK = "writedown-local-guest-ip-hmac-v1";

export type GuestUser = PublicUser & { guest: true };

export interface GuestAuthConfig {
  sessionDays: number;
  starterCredits: number;
  creationLimit: number;
  creationWindowMs: number;
}

export const DEFAULT_GUEST_AUTH_CONFIG: GuestAuthConfig = {
  sessionDays: GUEST_SESSION_DAYS,
  starterCredits: GUEST_STARTER_CREDITS,
  creationLimit: DEFAULT_GUEST_CREATION_LIMIT,
  creationWindowMs: DEFAULT_GUEST_CREATION_WINDOW_HOURS * HOUR_MS,
};

export interface NewGuestRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: number;
  guestIpHash: string;
}

export interface NewGuestSessionRecord {
  id: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

export interface GuestSessionLookup {
  sessionId: string;
  guest: GuestUser;
}

/** Storage boundary for guest identity, kept small so it can be faked in tests. */
export interface GuestIdentityStore {
  countRecentGuests(guestIpHash: string, since: number): Promise<number>;
  insertGuest(record: NewGuestRecord): Promise<void>;
  insertSession(record: NewGuestSessionRecord): Promise<void>;
  findGuestSession(
    sessionId: string,
    now: number
  ): Promise<GuestSessionLookup | null>;
  deleteSession(sessionId: string): Promise<void>;
}

export interface GuestCreditEngine {
  grantStarter(
    userId: string,
    options?: StarterGrantOptions
  ): Promise<{ granted: boolean; balance: number | null }>;
  getBalance(userId: string): Promise<number | null>;
}

export class GuestCreationLimitError extends Error {
  readonly limit: number;
  readonly windowMs: number;

  constructor(limit: number, windowMs: number) {
    super(
      "Too many guest sessions were started from this connection. Try again later or create an account."
    );
    this.name = "GuestCreationLimitError";
    this.limit = limit;
    this.windowMs = windowMs;
  }
}

export class GuestConfigError extends Error {
  constructor(message = "Guest sessions are temporarily unavailable.") {
    super(message);
    this.name = "GuestConfigError";
  }
}

export function guestEmailFor(id: string): string {
  return `guest-${id}@${GUEST_EMAIL_DOMAIN}`;
}

export function guestPasswordMarker(): string {
  return GUEST_PASSWORD_MARKER;
}

/** Deterministic keyed hash so the same IP only reveals itself to the server. */
export async function hashGuestIp(ip: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`writedown:guest-ip:v1:${ip}`)
  );
  const hex = Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `v1:${hex}`;
}

export function clientIpFromRequest(req: NextRequest): string {
  const cloudflareIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cloudflareIp) return cloudflareIp;

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;

  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

type Environment = Record<string, string | undefined>;

async function getEnvironment(): Promise<Environment> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return env as unknown as Environment;
  } catch {
    return process.env as unknown as Environment;
  }
}

function envValue(env: Environment, name: string): string {
  return env[name]?.trim() || process.env[name]?.trim() || "";
}

function positiveNumber(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function positiveInteger(value: string, fallback: number): number {
  return Math.max(1, Math.floor(positiveNumber(value, fallback)));
}

export async function getGuestHmacSecret(): Promise<string | null> {
  const env = await getEnvironment();
  const secret = envValue(env, "GUEST_IP_HMAC_SECRET");
  if (secret) return secret;
  if (process.env.NODE_ENV !== "production") return DEV_HMAC_FALLBACK;
  return null;
}

export async function getGuestAuthConfig(): Promise<GuestAuthConfig> {
  const env = await getEnvironment();
  return {
    sessionDays: GUEST_SESSION_DAYS,
    starterCredits: GUEST_STARTER_CREDITS,
    creationLimit: positiveInteger(
      envValue(env, "GUEST_CREATION_LIMIT_PER_IP") ||
        envValue(env, "GUEST_CREATION_LIMIT"),
      DEFAULT_GUEST_CREATION_LIMIT
    ),
    creationWindowMs:
      positiveNumber(
        envValue(env, "GUEST_CREATION_WINDOW_HOURS"),
        DEFAULT_GUEST_CREATION_WINDOW_HOURS
      ) * HOUR_MS,
  };
}

export async function getGuestIpHash(req: NextRequest): Promise<string> {
  const secret = await getGuestHmacSecret();
  if (!secret) throw new GuestConfigError();
  return hashGuestIp(clientIpFromRequest(req), secret);
}

export function createDrizzleGuestIdentityStore(
  db: Database
): GuestIdentityStore {
  return {
    async countRecentGuests(guestIpHash: string, since: number) {
      const [row] = await db
        .select({ total: count() })
        .from(users)
        .where(
          and(
            eq(users.isGuest, 1),
            eq(users.guestIpHash, guestIpHash),
            gte(users.createdAt, since)
          )
        );
      return Number(row?.total ?? 0);
    },

    async insertGuest(record: NewGuestRecord) {
      await db.insert(users).values({
        id: record.id,
        email: record.email,
        name: record.name,
        passwordHash: record.passwordHash,
        createdAt: record.createdAt,
        credits: 0,
        creditsStarterGranted: 0,
        isGuest: 1,
        guestIpHash: record.guestIpHash,
      });
    },

    async insertSession(record: NewGuestSessionRecord) {
      await db.insert(sessions).values(record);
    },

    async findGuestSession(sessionId: string, now: number) {
      const [row] = await db
        .select({
          sessionId: sessions.id,
          id: users.id,
          name: users.name,
          email: users.email,
          createdAt: users.createdAt,
          credits: users.credits,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(
          and(
            eq(sessions.id, sessionId),
            gt(sessions.expiresAt, now),
            eq(users.isGuest, 1)
          )
        )
        .limit(1);

      if (!row) return null;
      return {
        sessionId: row.sessionId,
        guest: {
          id: row.id,
          name: row.name,
          email: row.email,
          createdAt: row.createdAt,
          credits: row.credits,
          guest: true,
        },
      };
    },

    async deleteSession(sessionId: string) {
      await db.delete(sessions).where(eq(sessions.id, sessionId));
    },
  };
}

export interface GuestSessionResult {
  guest: GuestUser;
  token: string;
  expiresAt: number;
  sessionId: string;
}

export class GuestAuthService {
  constructor(
    private readonly store: GuestIdentityStore,
    private readonly credits: GuestCreditEngine,
    private readonly config: GuestAuthConfig = DEFAULT_GUEST_AUTH_CONFIG
  ) {}

  async createGuest(input: {
    ipHash: string;
    now?: number;
  }): Promise<GuestSessionResult> {
    const now = input.now ?? Date.now();
    const recent = await this.store.countRecentGuests(
      input.ipHash,
      now - this.config.creationWindowMs
    );
    if (recent >= this.config.creationLimit) {
      throw new GuestCreationLimitError(
        this.config.creationLimit,
        this.config.creationWindowMs
      );
    }

    const id = crypto.randomUUID();
    const token = createSessionToken();
    const sessionId = await hashSessionToken(token);
    const expiresAt = now + this.config.sessionDays * DAY_MS;

    await this.store.insertGuest({
      id,
      email: guestEmailFor(id),
      name: "Guest",
      passwordHash: guestPasswordMarker(),
      createdAt: now,
      guestIpHash: input.ipHash,
    });

    const balance = await this.ensureStarter(id);
    await this.store.insertSession({
      id: sessionId,
      userId: id,
      createdAt: now,
      expiresAt,
    });

    return {
      guest: {
        id,
        name: "Guest",
        email: guestEmailFor(id),
        createdAt: now,
        credits: balance,
        guest: true,
      },
      token,
      expiresAt,
      sessionId,
    };
  }

  /** Idempotently grants the guest allowance and returns the current balance. */
  async ensureStarter(userId: string): Promise<number> {
    const result = await this.credits.grantStarter(userId, {
      amount: this.config.starterCredits,
      reason: `One-time guest starter allowance (${this.config.starterCredits.toLocaleString(
        "en-US"
      )} credits)`,
    });
    return (
      result.balance ?? (await this.credits.getBalance(userId)) ?? 0
    );
  }

  async verifySession(
    token: string,
    options: { now?: number; ensureStarter?: boolean } = {}
  ): Promise<GuestSessionLookup | null> {
    const sessionId = await hashSessionToken(token);
    const row = await this.store.findGuestSession(
      sessionId,
      options.now ?? Date.now()
    );
    if (!row) return null;

    const credits =
      options.ensureStarter === false
        ? row.guest.credits ?? 0
        : await this.ensureStarter(row.guest.id);

    return {
      sessionId: row.sessionId,
      guest: { ...row.guest, credits, guest: true },
    };
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.store.deleteSession(sessionId);
  }
}

export async function createGuestService(
  db?: Database
): Promise<GuestAuthService> {
  const database = db ?? (await getDb());
  return new GuestAuthService(
    createDrizzleGuestIdentityStore(database),
    await createCreditEngine(database),
    await getGuestAuthConfig()
  );
}

export async function createGuestFromRequest(
  req: NextRequest,
  db?: Database
): Promise<GuestSessionResult> {
  const ipHash = await getGuestIpHash(req);
  const service = await createGuestService(db);
  return service.createGuest({ ipHash });
}

export async function getGuestFromRequest(
  req: NextRequest,
  db?: Database
): Promise<GuestSessionLookup | null> {
  const token = req.cookies.get(GUEST_SESSION_COOKIE)?.value;
  if (!token) return null;
  const service = await createGuestService(db);
  return service.verifySession(token);
}

export function setGuestSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: number
): void {
  res.cookies.set({
    name: GUEST_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export function clearGuestSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name: GUEST_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export { SESSION_COOKIE };
