import type { Database } from "@/db";
import { creditTransactions, users } from "@/db/schema";
import {
  STUDENT_AGENT_KEYS,
  type StudentAgentKey,
  type TaskCostEstimate,
  type TaskRemainingEstimate,
} from "@/lib/credit-types";
import { type Skill } from "@/lib/types";
import { and, desc, eq, sql } from "drizzle-orm";
import type { InferSelectModel } from "drizzle-orm";

export const STARTER_CREDITS = 7_500;
export const GUEST_STARTER_CREDITS = 2_500;
export const TOKENS_PER_CREDIT = 10;
export const MIN_ACTION_CREDITS = 36;

/**
 * Published cost ranges for the four student-facing task types. These mirror
 * the approved agent-by-complexity economics and are used only for friendly
 * pre-task estimates. Actual deductions remain measured by the credit engine.
 */
export const STUDENT_AGENT_CREDIT_RANGES: Record<
  StudentAgentKey,
  { minCredits: number; maxCredits: number }
> = {
  study_coach: { minCredits: 36, maxCredits: 90 },
  research_scout: { minCredits: 122, maxCredits: 292 },
  slide_builder: { minCredits: 341, maxCredits: 504 },
  report_writer: { minCredits: 237, maxCredits: 422 },
};

export type CreditTransactionType = "starter" | "deduct" | "refund";
export type CreditAgentCategory = "chat" | "agent_design" | "deck_design" | "report_design";
export type Complexity = "simple" | "moderate" | "large" | "intensive";

export interface CreditTransaction {
  id: string;
  userId: string;
  type: CreditTransactionType;
  amount: number; // signed: positive adds credits, negative deducts
  balanceAfter: number;
  reason: string;
  executionId: string | null;
  agentCategory: CreditAgentCategory | null;
  complexity: Complexity | null;
  idempotencyKey: string;
  createdAt: number;
}

/** Per-complexity credit costs from the corrected economics report (rounded). */
export const AGENT_COMPLEXITY_CREDIT_COSTS: Record<CreditAgentCategory, Record<Complexity, number>> = {
  chat: { simple: 36, moderate: 62, large: 90, intensive: 78 },
  agent_design: { simple: 54, moderate: 55, large: 55, intensive: 56 },
  deck_design: { simple: 419, moderate: 341, large: 504, intensive: 417 },
  report_design: { simple: 237, moderate: 286, large: 377, intensive: 422 },
};

/**
 * Per-student-agent measured averages (tokens per execution) used for "tasks
 * remaining" estimates. Rows match CREDIT_ECONOMICS_CORRECTED_REPORT.md
 * section 1.1 / 9.
 */
export const STUDENT_AGENT_AVG_TOKENS: Record<
  string,
  { label: string; unit: string; avgTokens: number }
> = {
  study_coach: { label: "Study Coach", unit: "sessions", avgTokens: 664 },
  agent_creator: { label: "Agent Creator", unit: "agents", avgTokens: 566 },
  research_scout: { label: "Research Scout", unit: "queries", avgTokens: 1_926 },
  slide_builder: { label: "Slide Builder", unit: "decks", avgTokens: 4_202 },
  report_writer: { label: "Report Writer", unit: "reports", avgTokens: 3_306 },
} as const;

/** Convert measured billable tokens into credits. Exact division, rounded up. */
export function creditsForTokens(totalTokens: number | null | undefined): number {
  if (totalTokens === null || totalTokens === undefined || totalTokens <= 0) return 0;
  return Math.ceil(totalTokens / TOKENS_PER_CREDIT);
}

/**
 * Credits needed to bring a preserved guest balance up to the registered
 * starter allowance. Never negative, so an account is topped up to the target
 * instead of receiving a second starter grant on top of its guest balance.
 */
export function starterTopUpAmount(
  currentCredits: number,
  targetCredits = STARTER_CREDITS
): number {
  const current = Number.isFinite(currentCredits)
    ? Math.max(0, Math.floor(currentCredits))
    : 0;
  return Math.max(0, targetCredits - current);
}

/** Credits charged for one completed execution (0 when nothing is billable). */
export function chargeForExecutionUsage(usage: AgentExecutionUsageLike | null): number {
  if (!usage || !usage.usageComplete) return 0;
  return creditsForTokens(usage.totalTokens);
}

/** Infer the audit category from an agent's skills. `web` agents bill as chat. */
export function agentCategoryFromSkills(skills: Skill[]): CreditAgentCategory | null {
  if (skills.includes("ppt")) return "deck_design";
  if (skills.includes("report")) return "report_design";
  return "chat";
}

/** "Tasks remaining" estimate for a credit balance, rounded to nearest 5. */
export function remainingTaskEstimates(credits: number): Record<string, { label: string; unit: string; remaining: number }> {
  const out: Record<string, { label: string; unit: string; remaining: number }> = {};
  for (const [key, meta] of Object.entries(STUDENT_AGENT_AVG_TOKENS)) {
    const avgCredits = meta.avgTokens / TOKENS_PER_CREDIT;
    const raw = credits / avgCredits;
    let remaining: number;
    if (raw >= 10) remaining = Math.max(0, Math.round(raw / 5) * 5);
    else remaining = Math.max(0, Math.floor(raw));
    out[key] = { label: meta.label, unit: meta.unit, remaining };
  }
  return out;
}

/** The four task types students use after their agents have been created. */
export function studentTaskEstimates(
  credits: number
): Record<StudentAgentKey, TaskRemainingEstimate> {
  const all = remainingTaskEstimates(credits);
  const out = {} as Record<StudentAgentKey, TaskRemainingEstimate>;
  for (const key of STUDENT_AGENT_KEYS) {
    const estimate = all[key];
    out[key] = {
      label: estimate.label,
      unit: estimate.unit,
      remaining: estimate.remaining,
    };
  }
  return out;
}

/** Backend-owned cost estimates shown before a task runs. */
export function studentTaskCostEstimates(): Record<
  StudentAgentKey,
  TaskCostEstimate
> {
  const out = {} as Record<StudentAgentKey, TaskCostEstimate>;
  for (const key of STUDENT_AGENT_KEYS) {
    const meta = STUDENT_AGENT_AVG_TOKENS[key];
    const range = STUDENT_AGENT_CREDIT_RANGES[key];
    out[key] = {
      key,
      label: meta.label,
      estimatedCredits: creditsForTokens(meta.avgTokens),
      minCredits: range.minCredits,
      maxCredits: range.maxCredits,
    };
  }
  return out;
}

/**
 * Maps a student agent to the task type used for its friendly estimate. When
 * an agent has multiple skills, use its most expensive capability so the
 * estimate never understates the likely work.
 */
export function studentAgentKeyFromSkills(
  skills: readonly Skill[]
): StudentAgentKey {
  if (skills.includes("ppt")) return "slide_builder";
  if (skills.includes("report")) return "report_writer";
  if (skills.includes("web")) return "research_scout";
  return "study_coach";
}

export function studentTaskCostEstimateForSkills(
  skills: readonly Skill[]
): TaskCostEstimate {
  return studentTaskCostEstimates()[studentAgentKeyFromSkills(skills)];
}

export function agentCreationCostEstimate(): {
  estimatedCredits: number;
  minCredits: number;
  maxCredits: number;
} {
  return {
    estimatedCredits: creditsForTokens(
      STUDENT_AGENT_AVG_TOKENS.agent_creator.avgTokens
    ),
    minCredits: AGENT_COMPLEXITY_CREDIT_COSTS.agent_design.simple,
    maxCredits: creditsForTokens(
      STUDENT_AGENT_AVG_TOKENS.agent_creator.avgTokens
    ),
  };
}

type AgentExecutionUsageLike = {
  usageComplete?: boolean | null;
  totalTokens: number | null;
};

export class InsufficientCreditsError extends Error {
  readonly requiredCredits: number;
  readonly availableCredits: number;

  constructor(
    message: string,
    requiredCredits = MIN_ACTION_CREDITS,
    availableCredits = 0
  ) {
    super(message);
    this.name = "InsufficientCreditsError";
    this.requiredCredits = requiredCredits;
    this.availableCredits = availableCredits;
  }
}

/** Thin storage abstraction so the engine stays testable without D1. */
export interface CreditStore {
  getBalance(userId: string): Promise<number | null>;
  claimStarterGrant(userId: string, amount: number): Promise<number | null>;
  applyDelta(userId: string, delta: number): Promise<number | null>;
  findByIdempotencyKey(key: string): Promise<CreditTransaction | null>;
  insertTransaction(tx: CreditTransaction): Promise<boolean>;
  updateBalanceAfter(idempotencyKey: string, balanceAfter: number): Promise<void>;
  deleteTransaction(idempotencyKey: string): Promise<void>;
  listTransactions(userId: string, limit?: number): Promise<CreditTransaction[]>;
}

function toTransaction(row: CreditTransactionRow): CreditTransaction {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type as CreditTransactionType,
    amount: row.amount,
    balanceAfter: row.balanceAfter,
    reason: row.reason,
    executionId: row.executionId ?? null,
    agentCategory: row.agentCategory as CreditAgentCategory | null,
    complexity: row.complexity as Complexity | null,
    idempotencyKey: row.idempotencyKey,
    createdAt: row.createdAt,
  };
}

type CreditTransactionRow = InferSelectModel<typeof creditTransactions>;

export interface StarterGrantOptions {
  amount?: number;
  reason?: string;
  idempotencyKey?: string;
}

export class CreditEngine {
  constructor(private store: CreditStore) {}

  /** Grants the one-time starter allowance to a brand-new user. Idempotent. */
  async grantStarter(
    userId: string,
    options: StarterGrantOptions = {}
  ): Promise<{ granted: boolean; balance: number | null }> {
    const amount = Math.max(
      0,
      Math.floor(options.amount ?? STARTER_CREDITS)
    );
    const newBalance = await this.store.claimStarterGrant(userId, amount);
    if (newBalance === null) {
      const balance = await this.store.getBalance(userId);
      return { granted: false, balance: balance ?? null };
    }
    const key = options.idempotencyKey ?? `starter:${userId}`;
    await this.store.insertTransaction({
      id: crypto.randomUUID(),
      userId,
      type: "starter",
      amount,
      balanceAfter: newBalance,
      reason:
        options.reason ??
        `One-time starter allowance (${amount.toLocaleString("en-US")} credits)`,
      executionId: null,
      agentCategory: null,
      complexity: null,
      idempotencyKey: key,
      createdAt: Date.now(),
    });
    return { granted: true, balance: newBalance };
  }

  /** Grants the one-time guest allowance. Idempotent per guest user. */
  async grantGuestStarter(
    userId: string
  ): Promise<{ granted: boolean; balance: number | null }> {
    return this.grantStarter(userId, {
      amount: GUEST_STARTER_CREDITS,
      reason: "One-time guest starter allowance (2,500 credits)",
    });
  }

  /** Deducts credits for an execution, guarded by idempotency key and balance. */
  async deduct(input: DeductInput): Promise<DeductResult> {
    const amount = Math.max(0, Math.floor(input.amount));
    if (amount === 0) {
      const balance = await this.store.getBalance(input.userId);
      return { duplicate: false, transaction: null, balanceAfter: balance ?? null, charged: 0 };
    }
    const idempotencyKey = input.idempotencyKey ?? `deduct:${input.executionId}`;

    const existing = await this.store.findByIdempotencyKey(idempotencyKey);
    if (existing) {
      return { duplicate: true, transaction: existing, balanceAfter: existing.balanceAfter, charged: 0 };
    }

    const tx: CreditTransaction = {
      id: crypto.randomUUID(),
      userId: input.userId,
      type: "deduct",
      amount: -amount,
      balanceAfter: -1, // placeholder until the balance update lands
      reason: input.reason,
      executionId: input.executionId,
      agentCategory: input.agentCategory ?? null,
      complexity: input.complexity ?? null,
      idempotencyKey,
      createdAt: Date.now(),
    };
    const inserted = await this.store.insertTransaction(tx);
    if (!inserted) {
      const dup = await this.store.findByIdempotencyKey(idempotencyKey);
      if (dup) {
        return { duplicate: true, transaction: dup, balanceAfter: dup.balanceAfter, charged: 0 };
      }
      throw new Error(`Could not record credit transaction for execution ${input.executionId}`);
    }

    const newBalance = await this.store.applyDelta(input.userId, -amount);
    if (newBalance === null) {
      await this.store.deleteTransaction(idempotencyKey);
      const availableCredits = (await this.store.getBalance(input.userId)) ?? 0;
      throw new InsufficientCreditsError(
        `Insufficient credits (need ${amount}, available ${availableCredits}) for execution ${input.executionId}`,
        amount,
        availableCredits
      );
    }

    await this.store.updateBalanceAfter(idempotencyKey, newBalance);
    return { duplicate: false, transaction: { ...tx, balanceAfter: newBalance }, balanceAfter: newBalance, charged: amount };
  }

  /** Refunds credits (audit-only system bug refunds). Idempotent by key. */
  async refund(input: RefundInput): Promise<RefundResult> {
    const amount = Math.max(0, Math.floor(input.amount));
    const idempotencyKey = input.idempotencyKey ?? `refund:${input.executionId}`;

    const existing = await this.store.findByIdempotencyKey(idempotencyKey);
    if (existing) {
      return { duplicate: true, transaction: existing, balanceAfter: existing.balanceAfter, charged: amount };
    }

    const tx: CreditTransaction = {
      id: crypto.randomUUID(),
      userId: input.userId,
      type: "refund",
      amount,
      balanceAfter: -1,
      reason: input.reason,
      executionId: input.executionId,
      agentCategory: input.agentCategory ?? null,
      complexity: input.complexity ?? null,
      idempotencyKey,
      createdAt: Date.now(),
    };
    const inserted = await this.store.insertTransaction(tx);
    if (!inserted) {
      const dup = await this.store.findByIdempotencyKey(idempotencyKey);
      if (dup) {
        return { duplicate: true, transaction: dup, balanceAfter: dup.balanceAfter, charged: dup.amount };
      }
      throw new Error(`Could not record refund for execution ${input.executionId}`);
    }

    const newBalance = await this.store.applyDelta(input.userId, amount);
    if (newBalance === null) {
      await this.store.deleteTransaction(idempotencyKey);
      throw new Error(`User ${input.userId} not found when refunding credits`);
    }

    await this.store.updateBalanceAfter(idempotencyKey, newBalance);
    return { duplicate: false, transaction: { ...tx, balanceAfter: newBalance }, balanceAfter: newBalance, charged: amount };
  }

  async getBalance(userId: string): Promise<number | null> {
    return this.store.getBalance(userId);
  }

  async listTransactions(userId: string, limit?: number): Promise<CreditTransaction[]> {
    return this.store.listTransactions(userId, limit);
  }
}

export interface DeductInput {
  userId: string;
  executionId: string;
  amount: number;
  reason: string;
  agentCategory?: CreditAgentCategory | null;
  complexity?: Complexity | null;
  idempotencyKey?: string;
}

export interface DeductResult {
  duplicate: boolean;
  transaction: CreditTransaction | null;
  balanceAfter: number | null;
  charged: number;
}

export interface RefundInput {
  userId: string;
  executionId: string;
  amount: number;
  reason: string;
  agentCategory?: CreditAgentCategory | null;
  complexity?: Complexity | null;
  idempotencyKey?: string;
}

export interface RefundResult {
  duplicate: boolean;
  transaction: CreditTransaction | null;
  balanceAfter: number | null;
  charged: number;
}

export type CreditTransactionDbRow = InferSelectModel<typeof creditTransactions>;

export function createDrizzleCreditStore(db: Database): CreditStore {
  return {
    async getBalance(userId: string): Promise<number | null> {
      const [row] = await db
        .select({ credits: users.credits })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return row ? row.credits : null;
    },

    async claimStarterGrant(userId: string, amount: number): Promise<number | null> {
      const rows = await db
        .update(users)
        .set({
          credits: sql`${users.credits} + ${amount}`,
          creditsStarterGranted: 1,
        })
        .where(and(eq(users.id, userId), eq(users.creditsStarterGranted, 0)))
        .returning({ credits: users.credits });
      return rows[0]?.credits ?? null;
    },

    async applyDelta(userId: string, delta: number): Promise<number | null> {
      const rows = await db
        .update(users)
        .set({ credits: sql`${users.credits} + ${delta}` })
        .where(
          and(eq(users.id, userId), sql`${users.credits} + ${delta} >= 0`)
        )
        .returning({ credits: users.credits });
      return rows[0]?.credits ?? null;
    },

    async findByIdempotencyKey(key: string): Promise<CreditTransaction | null> {
      const [row] = await db
        .select()
        .from(creditTransactions)
        .where(eq(creditTransactions.idempotencyKey, key))
        .limit(1);
      return row ? toTransaction(row) : null;
    },

    async insertTransaction(tx: CreditTransaction): Promise<boolean> {
      const rows = await db
        .insert(creditTransactions)
        .values({
          id: tx.id,
          userId: tx.userId,
          type: tx.type,
          amount: tx.amount,
          balanceAfter: tx.balanceAfter,
          reason: tx.reason,
          executionId: tx.executionId ?? null,
          agentCategory: tx.agentCategory ?? null,
          complexity: tx.complexity ?? null,
          idempotencyKey: tx.idempotencyKey,
          createdAt: tx.createdAt,
        })
        .onConflictDoNothing()
        .returning({ id: creditTransactions.id });
      return rows.length > 0;
    },

    async updateBalanceAfter(idempotencyKey: string, balanceAfter: number): Promise<void> {
      await db
        .update(creditTransactions)
        .set({ balanceAfter })
        .where(eq(creditTransactions.idempotencyKey, idempotencyKey));
    },

    async deleteTransaction(idempotencyKey: string): Promise<void> {
      await db.delete(creditTransactions).where(eq(creditTransactions.idempotencyKey, idempotencyKey));
    },

    async listTransactions(userId: string, limit = 50): Promise<CreditTransaction[]> {
      const rows = await db
        .select()
        .from(creditTransactions)
        .where(eq(creditTransactions.userId, userId))
        .orderBy(desc(creditTransactions.createdAt))
        .limit(limit);
      return rows.map(toTransaction);
    },
  };
}

export async function createCreditEngine(db?: Database): Promise<CreditEngine> {
  const database =
    db ?? (await (await import("@/db")).getDb());
  return new CreditEngine(createDrizzleCreditStore(database));
}

/** High-level route helper: deducts credits from a completed measurement when billable. */
export async function chargeExecutionForMeasurement(input: ChargeInput): Promise<ChargeResult> {
  const amount =
    input.usage?.usageComplete && input.usage.totalTokens !== null
      ? creditsForTokens(input.usage.totalTokens)
      : 0;
  if (amount <= 0) {
    const engine = await createCreditEngine(input.db);
    const balance = await engine.getBalance(input.userId);
    return { amount: 0, duplicate: false, balanceAfter: balance ?? null, charged: 0 };
  }
  const engine = await createCreditEngine(input.db);
  const result = await engine.deduct({
    userId: input.userId,
    executionId: input.executionId,
    amount,
    reason: input.reason ?? "Agent execution",
    agentCategory: input.agentCategory,
    complexity: input.complexity ?? null,
    idempotencyKey: input.idempotencyKey,
  });
  return { amount: result.charged, duplicate: result.duplicate, balanceAfter: result.balanceAfter ?? null, charged: result.charged };
}

export interface ChargeInput {
  db?: Database;
  userId: string;
  executionId: string;
  usage: AgentExecutionUsageLike | null;
  agentCategory: CreditAgentCategory | null;
  complexity?: Complexity | null;
  reason?: string;
  idempotencyKey?: string;
}

export interface ChargeResult {
  amount: number;
  duplicate: boolean;
  balanceAfter: number | null;
  charged: number;
}

/** Refunds a charge when a completed task could not be delivered. */
export async function refundExecutionCharge(input: {
  db: Database;
  userId: string;
  executionId: string;
  amount: number;
  reason: string;
  agentCategory?: CreditAgentCategory | null;
  complexity?: Complexity | null;
}): Promise<RefundResult> {
  const engine = await createCreditEngine(input.db);
  return engine.refund({
    userId: input.userId,
    executionId: input.executionId,
    amount: input.amount,
    reason: input.reason,
    agentCategory: input.agentCategory,
    complexity: input.complexity,
  });
}

/** Fail before spending an AI call when a student cannot afford the task. */
export async function requireMinimumBalance(
  db: Database,
  userId: string,
  requiredCredits = MIN_ACTION_CREDITS
): Promise<void> {
  const engine = await createCreditEngine(db);
  const balance = await engine.getBalance(userId);
  const availableCredits = balance ?? 0;
  if (balance === null || balance < requiredCredits) {
    throw new InsufficientCreditsError(
      `Insufficient credits (need ${requiredCredits}, available ${availableCredits})`,
      requiredCredits,
      availableCredits
    );
  }
}
