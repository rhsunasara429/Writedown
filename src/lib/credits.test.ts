import { describe, expect, it } from "vitest";
import {
  AGENT_COMPLEXITY_CREDIT_COSTS,
  agentCategoryFromSkills,
  agentCreationCostEstimate,
  chargeForExecutionUsage,
  CreditEngine,
  type CreditStore,
  type CreditTransaction,
  creditsForTokens,
  InsufficientCreditsError,
  remainingTaskEstimates,
  STARTER_CREDITS,
  studentAgentKeyFromSkills,
  studentTaskCostEstimateForSkills,
  studentTaskCostEstimates,
  studentTaskEstimates,
  TOKENS_PER_CREDIT,
} from "./credits";

class MemoryCreditStore implements CreditStore {
  readonly balances = new Map<string, number>();
  readonly starterGranted = new Set<string>();
  readonly transactions: CreditTransaction[] = [];
  private readonly byKey = new Map<string, CreditTransaction>();

  setBalance(userId: string, credits: number): void {
    this.balances.set(userId, credits);
  }

  async getBalance(userId: string): Promise<number | null> {
    return this.balances.has(userId) ? this.balances.get(userId)! : null;
  }

  async claimStarterGrant(userId: string, amount: number): Promise<number | null> {
    if (!this.balances.has(userId)) return null;
    if (this.starterGranted.has(userId)) return null;
    this.starterGranted.add(userId);
    const next = this.balances.get(userId)! + amount;
    this.balances.set(userId, next);
    return next;
  }

  async applyDelta(userId: string, delta: number): Promise<number | null> {
    if (!this.balances.has(userId)) return null;
    const current = this.balances.get(userId)!;
    if (current + delta < 0) return null;
    const next = current + delta;
    this.balances.set(userId, next);
    return next;
  }

  async findByIdempotencyKey(key: string): Promise<CreditTransaction | null> {
    return this.byKey.get(key) ?? null;
  }

  async insertTransaction(tx: CreditTransaction): Promise<boolean> {
    if (this.byKey.has(tx.idempotencyKey)) return false;
    this.byKey.set(tx.idempotencyKey, tx);
    this.transactions.push(tx);
    return true;
  }

  async updateBalanceAfter(idempotencyKey: string, balanceAfter: number): Promise<void> {
    const tx = this.byKey.get(idempotencyKey);
    if (!tx) return;
    const updated = { ...tx, balanceAfter };
    this.byKey.set(idempotencyKey, updated);
    const index = this.transactions.indexOf(tx);
    if (index >= 0) this.transactions[index] = updated;
  }

  async deleteTransaction(idempotencyKey: string): Promise<void> {
    const tx = this.byKey.get(idempotencyKey);
    if (!tx) return;
    this.byKey.delete(idempotencyKey);
    const index = this.transactions.indexOf(tx);
    if (index >= 0) this.transactions.splice(index, 1);
  }

  async listTransactions(userId: string, limit = 50): Promise<CreditTransaction[]> {
    return this.transactions.filter((tx) => tx.userId === userId).slice(-limit).reverse();
  }
}

function storeWithUser(credits: number): { store: MemoryCreditStore; engine: CreditEngine; userId: string } {
  const store = new MemoryCreditStore();
  const userId = crypto.randomUUID();
  store.setBalance(userId, credits);
  return { store, engine: new CreditEngine(store), userId };
}

describe("starter allowance", () => {
  it("grants the one-time 7,500 credit starter allowance", async () => {
    const { store, engine, userId } = storeWithUser(0);

    const first = await engine.grantStarter(userId);

    expect(first.granted).toBe(true);
    expect(first.balance).toBe(STARTER_CREDITS);
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS);
    expect(store.transactions).toHaveLength(1);
    expect(store.transactions[0]).toMatchObject({
      type: "starter",
      amount: STARTER_CREDITS,
      balanceAfter: STARTER_CREDITS,
      idempotencyKey: `starter:${userId}`,
    });
  });

  it("never double-grants the starter allowance", async () => {
    const { store, engine, userId } = storeWithUser(0);

    const first = await engine.grantStarter(userId);
    const second = await engine.grantStarter(userId);

    expect(first.granted).toBe(true);
    expect(second.granted).toBe(false);
    expect(second.balance).toBe(STARTER_CREDITS);
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS);
    expect(store.transactions.filter((tx) => tx.type === "starter")).toHaveLength(1);
  });

  it("is a no-op for a user that does not exist", async () => {
    const { engine } = storeWithUser(0);
    const result = await engine.grantStarter("missing-user");
    expect(result.granted).toBe(false);
    expect(result.balance).toBeNull();
  });
});

describe("credit pricing", () => {
  it("uses 10 tokens = 1 credit and rounds up", () => {
    expect(creditsForTokens(0)).toBe(0);
    expect(creditsForTokens(null)).toBe(0);
    expect(creditsForTokens(15)).toBe(2);
    expect(creditsForTokens(664)).toBe(67);
    expect(TOKENS_PER_CREDIT).toBe(10);
  });

  it("charges the measured per-agent per-complexity costs", () => {
    // Study Coach (chat)
    expect(creditsForTokens(360)).toBe(36); // simple
    expect(creditsForTokens(615)).toBe(62); // moderate
    expect(creditsForTokens(900)).toBe(90); // large
    expect(creditsForTokens(779)).toBe(78); // intensive
    // Agent Creator (agent_design) — ceil rounding
    expect(creditsForTokens(542)).toBe(55);
    expect(creditsForTokens(550)).toBe(55);
    expect(creditsForTokens(547)).toBe(55);
    expect(creditsForTokens(565)).toBe(57);
    // Research Scout (chat multi-step)
    expect(creditsForTokens(1_218)).toBe(122);
    expect(creditsForTokens(1_816)).toBe(182);
    expect(creditsForTokens(1_749)).toBe(175);
    expect(creditsForTokens(2_920)).toBe(292);
    // Slide Builder (deck_design)
    expect(creditsForTokens(4_189)).toBe(419);
    expect(creditsForTokens(3_413)).toBe(342);
    expect(creditsForTokens(5_039)).toBe(504);
    expect(creditsForTokens(4_169)).toBe(417);
    // Report Writer (report_design)
    expect(creditsForTokens(2_374)).toBe(238);
    expect(creditsForTokens(2_859)).toBe(286);
    expect(creditsForTokens(3_772)).toBe(378);
    expect(creditsForTokens(4_221)).toBe(423);
  });

  it("publishes the report's rounded per-complexity costs", () => {
    expect(AGENT_COMPLEXITY_CREDIT_COSTS.chat.simple).toBe(36);
    expect(AGENT_COMPLEXITY_CREDIT_COSTS.agent_design.simple).toBe(54);
    expect(AGENT_COMPLEXITY_CREDIT_COSTS.deck_design.large).toBe(504);
    expect(AGENT_COMPLEXITY_CREDIT_COSTS.report_design.intensive).toBe(422);
  });
});

describe("deduction for each agent category", () => {
  const cases: Array<{
    category: "chat" | "agent_design" | "deck_design" | "report_design";
    tokens: number;
  }> = [
    { category: "chat", tokens: 664 },
    { category: "agent_design", tokens: 566 },
    { category: "deck_design", tokens: 4_202 },
    { category: "report_design", tokens: 3_306 },
  ];

  for (const { category, tokens } of cases) {
    it(`deducts credits for ${category}`, async () => {
      const { store, engine, userId } = storeWithUser(STARTER_CREDITS);
      const executionId = crypto.randomUUID();

      const result = await engine.deduct({
        userId,
        executionId,
        amount: creditsForTokens(tokens),
        reason: `${category} execution`,
        agentCategory: category,
      });

      const expected = creditsForTokens(tokens);
      expect(result.charged).toBe(expected);
      expect(result.duplicate).toBe(false);
      expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS - expected);
      expect(store.transactions).toHaveLength(1);
      expect(store.transactions[0]).toMatchObject({
        type: "deduct",
        amount: -expected,
        balanceAfter: STARTER_CREDITS - expected,
        executionId,
        agentCategory: category,
      });
    });
  }
});

describe("successful and failed executions", () => {
  it("charges a successful execution from complete usage", () => {
    const usage = { usageComplete: true, totalTokens: 4_202 };
    expect(chargeForExecutionUsage(usage)).toBe(421);
  });

  it("charges nothing when usage is incomplete", () => {
    expect(chargeForExecutionUsage({ usageComplete: false, totalTokens: 999 })).toBe(0);
    expect(chargeForExecutionUsage({ usageComplete: null, totalTokens: 999 })).toBe(0);
  });

  it("charges nothing for failed model attempts with zero billable usage", async () => {
    const { store, engine, userId } = storeWithUser(STARTER_CREDITS);
    const executionId = crypto.randomUUID();

    const amount = chargeForExecutionUsage({ usageComplete: true, totalTokens: 0 });
    expect(amount).toBe(0);

    const result = await engine.deduct({
      userId,
      executionId,
      amount,
      reason: "Failed attempt (0 tokens)",
    });

    expect(result.charged).toBe(0);
    expect(result.transaction).toBeNull();
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS);
    expect(store.transactions).toHaveLength(0);
  });

  it("charges nothing when a failed execution reports no usage at all", () => {
    expect(chargeForExecutionUsage(null)).toBe(0);
    expect(chargeForExecutionUsage({ usageComplete: false, totalTokens: null })).toBe(0);
  });
});

describe("retries, fallback and partial failures", () => {
  it("bills only the successful call's tokens when a fallback succeeds", () => {
    // A successful gemini-3.1-flash-lite call that fell back from a 503 on 3.5.
    // Failed attempts carry zero tokens; the successful call reports 1,926 tokens.
    const usage = { usageComplete: true, totalTokens: 1_926 };
    expect(chargeForExecutionUsage(usage)).toBe(193);
  });

  it("bills successful calls only when a later workflow call fails", () => {
    // Two chat calls succeeded (150 + 30 tokens); a deck_design call then failed
    // and is excluded from the execution usage totals.
    const executionUsage = { usageComplete: true, totalTokens: 180 };
    expect(chargeForExecutionUsage(executionUsage)).toBe(18);
  });

  it("charges a retry only once thanks to the idempotency key", async () => {
    const { store, engine, userId } = storeWithUser(STARTER_CREDITS);
    const executionId = crypto.randomUUID();

    const first = await engine.deduct({
      userId,
      executionId,
      amount: 193,
      reason: "Research Scout retry",
      agentCategory: "chat",
    });
    const retry = await engine.deduct({
      userId,
      executionId,
      amount: 193,
      reason: "Research Scout retry",
      agentCategory: "chat",
    });

    expect(first.charged).toBe(193);
    expect(retry.duplicate).toBe(true);
    expect(retry.charged).toBe(0);
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS - 193);
    expect(store.transactions).toHaveLength(1);
  });
});

describe("refunds", () => {
  it("refunds credits and records an auditable transaction", async () => {
    const { store, engine, userId } = storeWithUser(STARTER_CREDITS);
    const executionId = crypto.randomUUID();

    await engine.deduct({ userId, executionId, amount: 200, reason: "bug" });
    const refund = await engine.refund({
      userId,
      executionId,
      amount: 200,
      reason: "duplicate deduction (engine bug)",
    });

    expect(refund.charged).toBe(200);
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS);
    const refundTx = store.transactions.find((tx) => tx.type === "refund");
    expect(refundTx).toMatchObject({ amount: 200, executionId });
  });

  it("refunds are idempotent", async () => {
    const { engine, userId } = storeWithUser(STARTER_CREDITS);
    const executionId = crypto.randomUUID();

    await engine.refund({ userId, executionId, amount: 100, reason: "bug" });
    const second = await engine.refund({ userId, executionId, amount: 100, reason: "bug" });

    expect(second.duplicate).toBe(true);
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS + 100);
  });
});

describe("concurrency and balance protection", () => {
  it("prevents concurrent double-spending", async () => {
    const { engine, userId } = storeWithUser(100);

    const results = await Promise.allSettled([
      engine.deduct({ userId, executionId: "exec-a", amount: 60, reason: "a" }),
      engine.deduct({ userId, executionId: "exec-b", amount: 60, reason: "b" }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].status === "rejected" && rejected[0].reason).toBeInstanceOf(
      InsufficientCreditsError
    );
    expect(await engine.getBalance(userId)).toBe(40);
  });

  it("prevents concurrent duplicate deduction of the same execution", async () => {
    const { store, engine, userId } = storeWithUser(STARTER_CREDITS);
    const executionId = crypto.randomUUID();

    const [first, second] = await Promise.all([
      engine.deduct({ userId, executionId, amount: 500, reason: "deck" }),
      engine.deduct({ userId, executionId, amount: 500, reason: "deck" }),
    ]);

    expect([first.duplicate, second.duplicate].filter(Boolean)).toHaveLength(1);
    expect(await engine.getBalance(userId)).toBe(STARTER_CREDITS - 500);
    expect(store.transactions.filter((tx) => tx.type === "deduct")).toHaveLength(1);
  });

  it("rejects a deduction that exceeds the balance without mutating it", async () => {
    const { store, engine, userId } = storeWithUser(50);

    await expect(
      engine.deduct({ userId, executionId: "exec-x", amount: 100, reason: "big" })
    ).rejects.toMatchObject({
      name: "InsufficientCreditsError",
      requiredCredits: 100,
      availableCredits: 50,
    });

    expect(await engine.getBalance(userId)).toBe(50);
    expect(store.transactions).toHaveLength(0);
  });

  it("never lets the balance go negative", async () => {
    const { engine, userId } = storeWithUser(100);
    const results = await Promise.allSettled([
      engine.deduct({ userId, executionId: "e1", amount: 80, reason: "a" }),
      engine.deduct({ userId, executionId: "e2", amount: 30, reason: "b" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const balance = await engine.getBalance(userId);
    expect(balance).toBeGreaterThanOrEqual(0);
    expect(balance).toBe(20);
  });
});

describe("transaction consistency", () => {
  it("records a consistent running balance after each movement", async () => {
    const { store, engine, userId } = storeWithUser(0);

    await engine.grantStarter(userId); // 7,500
    await engine.deduct({ userId, executionId: "e1", amount: 421, reason: "deck" });
    await engine.deduct({ userId, executionId: "e2", amount: 193, reason: "chat" });
    await engine.refund({ userId, executionId: "e1", amount: 421, reason: "bug" });

    const ordered = store.transactions.slice().sort((a, b) => a.createdAt - b.createdAt);
    const balances = ordered.map((tx) => tx.balanceAfter);
    expect(balances).toEqual([7_500, 7_079, 6_886, 7_307]);
    expect(await engine.getBalance(userId)).toBe(7_307);
  });

  it("lists transactions newest-first for audit", async () => {
    const { store, engine, userId } = storeWithUser(STARTER_CREDITS);
    await engine.deduct({ userId, executionId: "a", amount: 100, reason: "first" });
    await engine.deduct({ userId, executionId: "b", amount: 200, reason: "second" });

    const list = await engine.listTransactions(userId);
    expect(list.map((tx) => tx.executionId)).toEqual(["b", "a"]);
    expect(store.transactions.every((tx) => tx.userId === userId)).toBe(true);
  });
});

describe("student-facing estimates", () => {
  it("infers the audit category from skills", () => {
    expect(agentCategoryFromSkills(["ppt"])).toBe("deck_design");
    expect(agentCategoryFromSkills(["report"])).toBe("report_design");
    expect(agentCategoryFromSkills(["chat"])).toBe("chat");
    expect(agentCategoryFromSkills(["web"])).toBe("chat");
  });

  it("expresses the starter balance as friendly remaining tasks", () => {
    const estimates = remainingTaskEstimates(STARTER_CREDITS);
    expect(Object.keys(estimates)).toEqual([
      "study_coach",
      "agent_creator",
      "research_scout",
      "slide_builder",
      "report_writer",
    ]);
    // Cheaper single-call agents should show more remaining tasks than decks.
    expect(estimates.study_coach.remaining).toBeGreaterThan(
      estimates.slide_builder.remaining
    );
    expect(estimates.study_coach.remaining).toBeGreaterThan(0);
    expect(estimates.slide_builder.remaining).toBeGreaterThan(0);
    for (const meta of Object.values(estimates)) {
      expect(meta.unit).toMatch(/sessions|agents|queries|decks|reports/);
    }
  });

  it("shows zero remaining tasks at a zero balance", () => {
    const estimates = remainingTaskEstimates(0);
    for (const meta of Object.values(estimates)) {
      expect(meta.remaining).toBe(0);
    }
  });

  it("publishes estimates for exactly the four student-facing task types", () => {
    const estimates = studentTaskEstimates(STARTER_CREDITS);
    expect(Object.keys(estimates)).toEqual([
      "study_coach",
      "research_scout",
      "slide_builder",
      "report_writer",
    ]);
    expect(estimates.study_coach.remaining).toBe(115);
    expect(estimates.research_scout.remaining).toBe(40);
    expect(estimates.slide_builder.remaining).toBe(20);
    expect(estimates.report_writer.remaining).toBe(25);
  });

  it("publishes backend-owned task cost estimates without token details", () => {
    const costs = studentTaskCostEstimates();
    expect(costs.study_coach.estimatedCredits).toBe(67);
    expect(costs.research_scout.estimatedCredits).toBe(193);
    expect(costs.slide_builder.estimatedCredits).toBe(421);
    expect(costs.report_writer.estimatedCredits).toBe(331);
    expect(costs.slide_builder.minCredits).toBe(341);
    expect(costs.slide_builder.maxCredits).toBe(504);
    expect(agentCreationCostEstimate()).toEqual({
      estimatedCredits: 57,
      minCredits: 54,
      maxCredits: 57,
    });
  });

  it("maps agent skills to the conservative student task estimate", () => {
    expect(studentAgentKeyFromSkills(["chat"])).toBe("study_coach");
    expect(studentAgentKeyFromSkills(["web", "chat"])).toBe("research_scout");
    expect(studentAgentKeyFromSkills(["report", "web"])).toBe("report_writer");
    expect(studentAgentKeyFromSkills(["ppt", "report", "web"])).toBe(
      "slide_builder"
    );
    expect(studentTaskCostEstimateForSkills(["web"]).estimatedCredits).toBe(193);
  });
});