import { NextRequest, NextResponse } from "next/server";
import type { BatchItem } from "drizzle-orm/batch";
import { and, count, eq, gt, gte, ne, or, sql } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb, type Database } from "@/db";
import { creditTransactions, sessions, users } from "@/db/schema";
import {
  createSessionToken,
  hashSessionToken,
  SESSION_COOKIE,
  toPublicUser,
} from "./auth";
import {
  createCreditEngine,
  GUEST_STARTER_CREDITS,
  STARTER_CREDITS,
  starterTopUpAmount,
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

/** Credentials supplied by the signup form, applied to the converted user. */
export interface GuestIdentityCredentials {
  name?: string;
  email?: string;
  passwordHash?: string;
}

/**
 * Sentinel expiry stored on the guest session that was consumed by a
 * conversion. Guest endpoints already reject the session because the user is
 * no longer a guest; this also makes the session unusable by expiry checks and
 * lets an interrupted/retried signup recognise that conversion already
 * committed without granting the top-up twice.
 */
export const CONVERTED_GUEST_SESSION_EXPIRES_AT = 0;

export type GuestConversionErrorCode =
  | "no_guest_session"
  | "email_in_use"
  | "conversion_failed";

/** Safe, client-facing conversion failure with a stable code. */
export class GuestConversionError extends Error {
  readonly code: GuestConversionErrorCode;
  readonly status: number;

  constructor(code: GuestConversionErrorCode, message: string, status: number) {
    super(message);
    this.name = "GuestConversionError";
    this.code = code;
    this.status = status;
  }
}

export interface GuestConversionUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: number;
  lastLoginAt: number | null;
  loginCount: number;
  credits: number;
  creditsStarterGranted: number;
  isGuest: number;
}

export interface GuestConversionSession {
  id: string;
  userId: string;
  expiresAt: number;
}

export interface GuestConversionTopUp {
  id: string;
  userId: string;
  type: "starter";
  amount: number;
  balanceAfter: number;
  reason: string;
  executionId: null;
  agentCategory: null;
  complexity: null;
  idempotencyKey: string;
  createdAt: number;
}

export interface GuestConversionIdentity {
  name: string;
  email: string;
  passwordHash: string;
}

export interface GuestConversionCommitInput {
  userId: string;
  identity?: GuestConversionIdentity;
  /**
   * When set, the conversion is the account's first registered login:
   * stamp `lastLoginAt` and increment `loginCount` in the same batch.
   * Retries of a completed conversion leave this unset so a retry cannot
   * double-count a single sign-up.
   */
  loginRecordedAt?: number;
  finalBalance: number;
  topUp: GuestConversionTopUp | null;
  newSession: {
    id: string;
    userId: string;
    createdAt: number;
    expiresAt: number;
  };
  /** The consumed guest session. It is expired but retained for retry safety. */
  invalidateSessionId: string;
}

/** Storage boundary for guest conversion, kept small so it can be faked. */
export interface GuestConversionStore {
  findSessionForConversion(
    sessionId: string,
    now: number
  ): Promise<GuestConversionSession | null>;
  findUser(userId: string): Promise<GuestConversionUser | null>;
  findTopUp(idempotencyKey: string): Promise<GuestConversionTopUp | null>;
  emailBelongsToAnotherUser(email: string, userId: string): Promise<boolean>;
  /** Applies the user, credit-ledger, session changes atomically. */
  commitConversion(input: GuestConversionCommitInput): Promise<void>;
}

function isUniqueEmailConstraint(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("UNIQUE constraint failed: users.email") ||
    (message.includes("UNIQUE") && message.toLowerCase().includes("email"))
  );
}

export function createDrizzleGuestConversionStore(
  db: Database
): GuestConversionStore {
  return {
    async findSessionForConversion(sessionId, now) {
      const [row] = await db
        .select({
          id: sessions.id,
          userId: sessions.userId,
          expiresAt: sessions.expiresAt,
        })
        .from(sessions)
        .where(
          and(
            eq(sessions.id, sessionId),
            or(
              gt(sessions.expiresAt, now),
              eq(sessions.expiresAt, CONVERTED_GUEST_SESSION_EXPIRES_AT)
            )
          )
        )
        .limit(1);
      return row ?? null;
    },

    async findUser(userId) {
      const [row] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          passwordHash: users.passwordHash,
          createdAt: users.createdAt,
          lastLoginAt: users.lastLoginAt,
          loginCount: users.loginCount,
          credits: users.credits,
          creditsStarterGranted: users.creditsStarterGranted,
          isGuest: users.isGuest,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return row ?? null;
    },

    async findTopUp(idempotencyKey) {
      const [row] = await db
        .select({
          id: creditTransactions.id,
          userId: creditTransactions.userId,
          type: creditTransactions.type,
          amount: creditTransactions.amount,
          balanceAfter: creditTransactions.balanceAfter,
          reason: creditTransactions.reason,
          executionId: creditTransactions.executionId,
          agentCategory: creditTransactions.agentCategory,
          complexity: creditTransactions.complexity,
          idempotencyKey: creditTransactions.idempotencyKey,
          createdAt: creditTransactions.createdAt,
        })
        .from(creditTransactions)
        .where(eq(creditTransactions.idempotencyKey, idempotencyKey))
        .limit(1);
      return row ? ({ ...row, type: "starter" } as GuestConversionTopUp) : null;
    },

    async emailBelongsToAnotherUser(email, userId) {
      const [row] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.email, email), ne(users.id, userId)))
        .limit(1);
      return Boolean(row);
    },

    async commitConversion(input) {
      const statements: BatchItem<"sqlite">[] = [];

      if (input.topUp) {
        statements.push(
          db
            .insert(creditTransactions)
            .values({
              id: input.topUp.id,
              userId: input.topUp.userId,
              type: input.topUp.type,
              amount: input.topUp.amount,
              balanceAfter: input.topUp.balanceAfter,
              reason: input.topUp.reason,
              executionId: input.topUp.executionId,
              agentCategory: input.topUp.agentCategory,
              complexity: input.topUp.complexity,
              idempotencyKey: input.topUp.idempotencyKey,
              createdAt: input.topUp.createdAt,
            })
            .onConflictDoNothing()
        );
      }

      if (input.identity) {
        statements.push(
          db
            .update(users)
            .set({
              name: input.identity.name,
              email: input.identity.email,
              passwordHash: input.identity.passwordHash,
              isGuest: 0,
              credits: input.finalBalance,
              creditsStarterGranted: 1,
              guestIpHash: null,
              ...(input.loginRecordedAt !== undefined
                ? {
                    lastLoginAt: input.loginRecordedAt,
                    loginCount: sql`${users.loginCount} + 1`,
                  }
                : {}),
            })
            .where(and(eq(users.id, input.userId), eq(users.isGuest, 1)))
        );
      }

      // Invalidate the consumed guest session without deleting its row: the
      // sentinel keeps a completed conversion retry-safe.
      statements.push(
        db
          .update(sessions)
          .set({ expiresAt: CONVERTED_GUEST_SESSION_EXPIRES_AT })
          .where(
            and(
              eq(sessions.userId, input.userId),
              eq(sessions.id, input.invalidateSessionId)
            )
          )
      );

      statements.push(
        db.insert(sessions).values({
          id: input.newSession.id,
          userId: input.newSession.userId,
          createdAt: input.newSession.createdAt,
          expiresAt: input.newSession.expiresAt,
        })
      );

      await db.batch(
        statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]
      );
    },
  };
}

/**
 * Core conversion. Preserves the guest user row and its remaining credits,
 * tops the account up to exactly STARTER_CREDITS (only the shortfall), and is
 * safe to retry: the stable credit idempotency key plus the consumed-session
 * sentinel prevent a second starter grant.
 */
export async function convertGuestWithStore(
  store: GuestConversionStore,
  token: string,
  options: GuestIdentityCredentials = {},
  now = Date.now()
): Promise<{
  user: PublicUser;
  token: string;
  expiresAt: number;
  topUpAmount: number;
}> {
  const sessionId = await hashSessionToken(token);
  const session = await store.findSessionForConversion(sessionId, now);
  if (!session) {
    throw new GuestConversionError(
      "no_guest_session",
      "No active guest session found.",
      401
    );
  }

  const user = await store.findUser(session.userId);
  if (!user) {
    throw new GuestConversionError(
      "no_guest_session",
      "No active guest session found.",
      401
    );
  }

  // Stable per-user key: a retry can never insert a second starter top-up.
  const idempotencyKey = `topup_guest_${user.id}`;
  const existingTopUp = await store.findTopUp(idempotencyKey);
  const isGuest = user.isGuest === 1;

  // A registered account only reaches this path through a completed
  // conversion (old guest cookie still present). Anything else is invalid.
  if (!isGuest && !existingTopUp) {
    throw new GuestConversionError(
      "no_guest_session",
      "No active guest session found.",
      401
    );
  }

  if (
    isGuest &&
    (await store.emailBelongsToAnotherUser(
      options.email ?? user.email,
      user.id
    ))
  ) {
    throw new GuestConversionError(
      "email_in_use",
      "An account with this email already exists. Try signing in.",
      409
    );
  }

  let identity: GuestConversionIdentity | undefined;
  let topUp: GuestConversionTopUp | null = null;
  let finalBalance = user.credits;
  let topUpAmount = existingTopUp?.amount ?? 0;

  if (isGuest) {
    identity = {
      name: options.name ?? user.name,
      email: options.email ?? user.email,
      passwordHash: options.passwordHash ?? user.passwordHash,
    };

    if (existingTopUp) {
      // Reconcile a partially written legacy attempt without paying twice.
      finalBalance = existingTopUp.balanceAfter;
      topUpAmount = existingTopUp.amount;
    } else {
      const guestCredits = Math.max(0, Math.floor(user.credits));
      topUpAmount = starterTopUpAmount(guestCredits);
      finalBalance = guestCredits + topUpAmount;
      topUp = {
        id: crypto.randomUUID(),
        userId: user.id,
        type: "starter",
        amount: topUpAmount,
        balanceAfter: finalBalance,
        reason: `Guest top-up to ${STARTER_CREDITS.toLocaleString(
          "en-US"
        )} starter credits`,
        executionId: null,
        agentCategory: null,
        complexity: null,
        idempotencyKey,
        createdAt: now,
      };
    }
  } else {
    // A completed conversion can only be safely retried by the same identity
    // that owns the preserved account. Refuse a leftover guest cookie used to
    // sign up with a different email.
    if (
      options.email !== undefined &&
      options.email.trim().toLowerCase() !== user.email.toLowerCase()
    ) {
      throw new GuestConversionError(
        "no_guest_session",
        "No active guest session found.",
        401
      );
    }

    finalBalance = existingTopUp?.balanceAfter ?? user.credits;
    topUpAmount = existingTopUp?.amount ?? 0;
  }

  const rawToken = createSessionToken();
  const newSessionId = await hashSessionToken(rawToken);
  const expiresAt = now + GUEST_SESSION_DAYS * DAY_MS;
  const sessionUserId = user.id;

  try {
    await store.commitConversion({
      userId: user.id,
      identity,
      // First conversion opens the first registered session; retries of a
      // completed conversion (identity undefined) must not recount it.
      loginRecordedAt: isGuest ? now : undefined,
      finalBalance,
      topUp,
      newSession: {
        id: newSessionId,
        userId: sessionUserId,
        createdAt: now,
        expiresAt,
      },
      invalidateSessionId: session.id,
    });
  } catch (error) {
    if (isUniqueEmailConstraint(error)) {
      throw new GuestConversionError(
        "email_in_use",
        "An account with this email already exists. Try signing in.",
        409
      );
    }
    throw new GuestConversionError(
      "conversion_failed",
      "Account creation failed. Try again.",
      500
    );
  }

  const updated = (await store.findUser(user.id)) ?? user;
  return {
    user: toPublicUser(updated),
    token: rawToken,
    expiresAt,
    topUpAmount,
  };
}

/**
 * Convert the guest identified by the secure guest session cookie into a
 * registered account. The caller is responsible for setting the authenticated
 * session cookie and clearing the guest cookie on success.
 */
export async function convertGuestToAccount(
  req: NextRequest,
  db?: Database,
  options?: GuestIdentityCredentials
): Promise<{
  user: PublicUser;
  token: string;
  expiresAt: number;
  topUpAmount: number;
}> {
  const token = req.cookies.get(GUEST_SESSION_COOKIE)?.value;
  if (!token) {
    throw new GuestConversionError(
      "no_guest_session",
      "No active guest session found.",
      401
    );
  }

  const database = db ?? (await getDb());
  return convertGuestWithStore(
    createDrizzleGuestConversionStore(database),
    token,
    options
  );
}
