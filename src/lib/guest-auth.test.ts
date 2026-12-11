import { describe, expect, it } from "vitest";
import {
  CONVERTED_GUEST_SESSION_EXPIRES_AT,
  GuestConversionError,
  convertGuestWithStore,
  type GuestConversionCommitInput,
  type GuestConversionSession,
  type GuestConversionStore,
  type GuestConversionTopUp,
  type GuestConversionUser,
} from "./guest-auth";
import { hashSessionToken } from "./auth";
import { STARTER_CREDITS } from "./credits";

const DAY_MS = 24 * 60 * 60 * 1000;

class MemoryGuestConversionStore implements GuestConversionStore {
  readonly users = new Map<string, GuestConversionUser>();
  readonly sessions = new Map<string, GuestConversionSession>();
  readonly topUps = new Map<string, GuestConversionTopUp>();
  failNextCommit: Error | null = null;

  async findSessionForConversion(sessionId: string, now: number) {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    if (
      session.expiresAt > now ||
      session.expiresAt === CONVERTED_GUEST_SESSION_EXPIRES_AT
    ) {
      return { ...session };
    }
    return null;
  }

  async findUser(userId: string) {
    const user = this.users.get(userId);
    return user ? { ...user } : null;
  }

  async findTopUp(idempotencyKey: string) {
    const topUp = this.topUps.get(idempotencyKey);
    return topUp ? { ...topUp } : null;
  }

  async emailBelongsToAnotherUser(email: string, userId: string) {
    return Array.from(this.users.values()).some(
      (user) => user.id !== userId && user.email === email
    );
  }

  async commitConversion(input: GuestConversionCommitInput) {
    if (this.failNextCommit) {
      const error = this.failNextCommit;
      this.failNextCommit = null;
      throw error;
    }

    const user = this.users.get(input.userId);
    if (!user) throw new Error("missing user");

    if (input.identity) {
      const duplicate = Array.from(this.users.values()).some(
        (other) =>
          other.id !== input.userId && other.email === input.identity!.email
      );
      if (duplicate) {
        throw new Error("UNIQUE constraint failed: users.email");
      }
    }

    if (input.topUp && !this.topUps.has(input.topUp.idempotencyKey)) {
      this.topUps.set(input.topUp.idempotencyKey, { ...input.topUp });
    }

    if (input.identity) {
      this.users.set(input.userId, {
        ...user,
        name: input.identity.name,
        email: input.identity.email,
        passwordHash: input.identity.passwordHash,
        isGuest: 0,
        credits: input.finalBalance,
        creditsStarterGranted: 1,
        lastLoginAt:
          input.loginRecordedAt ?? user.lastLoginAt,
        loginCount:
          input.loginRecordedAt !== undefined
            ? (user.loginCount ?? 0) + 1
            : user.loginCount,
      });
    }

    const oldSession = this.sessions.get(input.invalidateSessionId);
    if (oldSession) {
      oldSession.expiresAt = CONVERTED_GUEST_SESSION_EXPIRES_AT;
    }
    this.sessions.set(input.newSession.id, { ...input.newSession });
  }
}

async function seedGuest(
  store: MemoryGuestConversionStore,
  credits: number,
  options: { email?: string; now?: number } = {}
) {
  const now = options.now ?? Date.now();
  const id = crypto.randomUUID();
  const user: GuestConversionUser = {
    id,
    name: "Guest",
    email: options.email ?? `guest-${id}@guests.writedown.local`,
    passwordHash: "guest$password-disabled",
    createdAt: now,
    lastLoginAt: null,
    loginCount: 0,
    credits,
    creditsStarterGranted: 1,
    isGuest: 1,
  };
  store.users.set(id, user);

  const token = crypto.randomUUID();
  const sessionId = await hashSessionToken(token);
  store.sessions.set(sessionId, {
    id: sessionId,
    userId: id,
    expiresAt: now + 180 * DAY_MS,
  });

  return { user, token, sessionId };
}

function seedRegisteredUser(
  store: MemoryGuestConversionStore,
  options: { credits: number; email: string }
) {
  const id = crypto.randomUUID();
  const user: GuestConversionUser = {
    id,
    name: "Existing Student",
    email: options.email,
    passwordHash: "registered-hash",
    createdAt: Date.now(),
    lastLoginAt: null,
    loginCount: 0,
    credits: options.credits,
    creditsStarterGranted: 1,
    isGuest: 0,
  };
  store.users.set(id, user);
  return user;
}

function activeGuestSession(
  store: MemoryGuestConversionStore,
  sessionId: string,
  now = Date.now()
): boolean {
  const session = store.sessions.get(sessionId);
  if (!session) return false;
  const user = store.users.get(session.userId);
  return Boolean(user && user.isGuest === 1 && session.expiresAt > now);
}

describe("guest-to-account credit conversion", () => {
  const cases = [
    { current: 2_500, topUp: 5_000 },
    { current: 1_000, topUp: 6_500 },
    { current: 0, topUp: 7_500 },
  ];

  for (const { current, topUp } of cases) {
    it(`tops a guest with ${current} credits up to ${STARTER_CREDITS}`, async () => {
      const store = new MemoryGuestConversionStore();
      const { user, token } = await seedGuest(store, current);

      const result = await convertGuestWithStore(store, token, {
        name: "Aarav Sharma",
        email: "aarav@college.edu",
        passwordHash: "registered-hash",
      });

      expect(result.user.id).toBe(user.id);
      expect(result.user.guest).toBe(false);
      expect(result.user.credits).toBe(STARTER_CREDITS);
      expect(result.topUpAmount).toBe(topUp);

      const saved = store.users.get(user.id)!;
      expect(saved).toMatchObject({
        isGuest: 0,
        credits: STARTER_CREDITS,
        creditsStarterGranted: 1,
        name: "Aarav Sharma",
        email: "aarav@college.edu",
        passwordHash: "registered-hash",
        loginCount: 1,
      });
      expect(saved.lastLoginAt).toEqual(expect.any(Number));

      const transactions = Array.from(store.topUps.values());
      expect(transactions).toHaveLength(1);
      expect(transactions[0]).toMatchObject({
        type: "starter",
        userId: user.id,
        amount: topUp,
        balanceAfter: STARTER_CREDITS,
        idempotencyKey: `topup_guest_${user.id}`,
      });
    });
  }

  it("never replaces an authenticated account's existing balance", async () => {
    const store = new MemoryGuestConversionStore();
    const existing = seedRegisteredUser(store, {
      credits: 5_000,
      email: "existing@college.edu",
    });
    const { token } = await seedGuest(store, 1_000);

    await convertGuestWithStore(store, token, {
      name: "New Student",
      email: "new@college.edu",
      passwordHash: "new-hash",
    });

    expect(store.users.get(existing.id)).toMatchObject({
      email: "existing@college.edu",
      credits: 5_000,
      isGuest: 0,
    });
  });
});

describe("conversion retries", () => {
  it("does not duplicate the starter top-up when the same guest retries", async () => {
    const store = new MemoryGuestConversionStore();
    const { user, token } = await seedGuest(store, 1_000);
    const credentials = {
      name: "Aarav Sharma",
      email: "aarav@college.edu",
      passwordHash: "registered-hash",
    };

    const first = await convertGuestWithStore(store, token, credentials);
    const retry = await convertGuestWithStore(store, token, credentials);

    expect(first.topUpAmount).toBe(6_500);
    expect(retry.topUpAmount).toBe(6_500);
    expect(store.users.get(user.id)!.credits).toBe(STARTER_CREDITS);
    // A retry of the same conversion must not double-count the first login.
    expect(store.users.get(user.id)!.loginCount).toBe(1);
    expect(store.topUps.size).toBe(1);
    expect(
      Array.from(store.topUps.values()).reduce((sum, tx) => sum + tx.amount, 0)
    ).toBe(6_500);
  });

  it("safely resumes after an interrupted commit", async () => {
    const store = new MemoryGuestConversionStore();
    const { user, token, sessionId } = await seedGuest(store, 1_000);
    const credentials = {
      name: "Aarav Sharma",
      email: "aarav@college.edu",
      passwordHash: "registered-hash",
    };

    store.failNextCommit = new Error("simulated database interruption");

    await expect(
      convertGuestWithStore(store, token, credentials)
    ).rejects.toMatchObject({ code: "conversion_failed" });

    // Nothing was lost: the guest is intact and the same session can retry.
    expect(store.users.get(user.id)).toMatchObject({
      isGuest: 1,
      credits: 1_000,
    });
    expect(store.topUps.size).toBe(0);
    expect(activeGuestSession(store, sessionId)).toBe(true);

    const retry = await convertGuestWithStore(store, token, credentials);
    expect(retry.user.credits).toBe(STARTER_CREDITS);
    expect(store.topUps.size).toBe(1);
    expect(store.users.get(user.id)!.credits).toBe(STARTER_CREDITS);
  });

  it("rejects a completed conversion retried with a different email", async () => {
    const store = new MemoryGuestConversionStore();
    const { token } = await seedGuest(store, 1_000);
    const credentials = {
      name: "Aarav Sharma",
      email: "aarav@college.edu",
      passwordHash: "registered-hash",
    };

    await convertGuestWithStore(store, token, credentials);

    await expect(
      convertGuestWithStore(store, token, {
        ...credentials,
        email: "someone-else@college.edu",
      })
    ).rejects.toMatchObject({ code: "no_guest_session" });

    // The original account and its single top-up are untouched.
    expect(store.topUps.size).toBe(1);
  });

  it("keeps guest credits and workspace when the email is already taken", async () => {
    const store = new MemoryGuestConversionStore();
    seedRegisteredUser(store, { credits: 7_500, email: "taken@college.edu" });
    const { user, token, sessionId } = await seedGuest(store, 1_000);

    const attempt = convertGuestWithStore(store, token, {
      name: "Aarav Sharma",
      email: "taken@college.edu",
      passwordHash: "registered-hash",
    });

    await expect(attempt).rejects.toBeInstanceOf(GuestConversionError);
    await expect(attempt).rejects.toMatchObject({ code: "email_in_use" });

    expect(store.users.get(user.id)).toMatchObject({
      isGuest: 1,
      credits: 1_000,
    });
    expect(store.topUps.size).toBe(0);
    expect(activeGuestSession(store, sessionId)).toBe(true);

    const retry = await convertGuestWithStore(store, token, {
      name: "Aarav Sharma",
      email: "aarav@college.edu",
      passwordHash: "registered-hash",
    });
    expect(retry.user.credits).toBe(STARTER_CREDITS);
  });
});

describe("guest session invalidation", () => {
  it("invalidates the guest session and issues a normal authenticated session", async () => {
    const store = new MemoryGuestConversionStore();
    const { token, sessionId } = await seedGuest(store, 2_000);
    const now = Date.now();

    const result = await convertGuestWithStore(
      store,
      token,
      {
        name: "Aarav Sharma",
        email: "aarav@college.edu",
        passwordHash: "registered-hash",
      },
      now
    );

    expect(activeGuestSession(store, sessionId, now)).toBe(false);
    expect(store.sessions.get(sessionId)?.expiresAt).toBe(
      CONVERTED_GUEST_SESSION_EXPIRES_AT
    );

    const authenticatedSession = store.sessions.get(
      await hashSessionToken(result.token)
    );
    expect(authenticatedSession).toMatchObject({
      userId: result.user.id,
      createdAt: now,
      expiresAt: now + 180 * DAY_MS,
    });
    expect(result.token).not.toBe(token);
  });
});
