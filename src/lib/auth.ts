import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, type InferSelectModel } from "drizzle-orm";
import { getDb } from "@/db";
import type { Database } from "@/db";
import { sessions, users } from "@/db/schema";
import type { PublicUser } from "./types";

type UserRow = InferSelectModel<typeof users>;

export const SESSION_COOKIE = "wd_session";
export const SESSION_DAYS = 30;

const PBKDF2_ITERATIONS = 100_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** Hashes a session token before it is stored. Raw tokens never touch D1. */
export async function hashSessionToken(token: string): Promise<string> {
  return sha256(token);
}

/** Cryptographically random, URL-safe session token (256 bits of entropy). */
export function createSessionToken(): string {
  return bytesToBase64(crypto.getRandomValues(new Uint8Array(32)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(
    new Uint8Array(bits)
  )}`;
}

export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const [scheme, iterationsRaw, saltB64, hashB64] = stored.split("$");
  if (scheme !== "pbkdf2_sha256" || !saltB64 || !hashB64) return false;
  const iterations = Number(iterationsRaw);
  if (!Number.isFinite(iterations) || iterations < 1000) return false;

  try {
    const salt = base64ToBytes(saltB64);
    const expected = base64ToBytes(hashB64);
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt,
          iterations,
          hash: "SHA-256",
        },
        key,
        expected.length * 8
      )
    );
    if (bits.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

type PublicUserRow = Pick<
  UserRow,
  "id" | "name" | "email" | "createdAt" | "credits" | "creditsStarterGranted"
> & { isGuest?: number | null };

export function toPublicUser(row: PublicUserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.createdAt,
    guest: row.isGuest === 1,
    credits: row.credits ?? 0,
  };
}

export async function createSession(
  userId: string,
  options: { days?: number; now?: number } = {}
): Promise<{ token: string; expiresAt: number }> {
  const token = createSessionToken();
  const id = await hashSessionToken(token);
  const now = options.now ?? Date.now();
  const days = options.days ?? SESSION_DAYS;
  const expiresAt = now + days * 24 * 60 * 60 * 1000;
  const db = await getDb();
  await db.insert(sessions).values({ id, userId, createdAt: now, expiresAt });
  return { token, expiresAt };
}

export async function getSession(
  req: NextRequest
): Promise<{ user: PublicUser; sessionId: string } | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const sessionId = await hashSessionToken(token);
  const db = await getDb();
  const [row] = await db
    .select({ sessionId: sessions.id, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.id, sessionId),
        gt(sessions.expiresAt, Date.now()),
        // Guest accounts share the users/sessions tables, but a guest
        // identity may never authenticate as a registered user.
        eq(users.isGuest, 0)
      )
    )
    .limit(1);

  if (!row || row.user.isGuest === 1) return null;
  return { user: toPublicUser(row.user), sessionId: row.sessionId };
}

export async function getUser(req: NextRequest): Promise<PublicUser | null> {
  const session = await getSession(req);
  return session?.user ?? null;
}

export interface Viewer {
  id: string;
  user: PublicUser;
  guest: false;
}

export async function getViewer(req: NextRequest): Promise<Viewer | null> {
  const session = await getSession(req);
  if (!session) return null;
  return { id: session.user.id, user: session.user, guest: false };
}

export function setSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: number
): void {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function grantStarterCredits(db: Database, userId: string): Promise<number> {
  const { createCreditEngine } = await import("@/lib/credits");
  const engine = await createCreditEngine(db);
  const { balance } = await engine.grantStarter(userId);
  return balance ?? 0;
}
