import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents } from "@/db/schema";
import { getViewer } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import type { CreditBalanceResponse } from "@/lib/credit-types";
import {
  createCreditEngine,
  studentAgentKeyFromSkills,
  studentTaskCostEstimates,
  studentTaskEstimates,
  STARTER_CREDITS,
} from "@/lib/credits";
import { parseSkills } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const engine = await createCreditEngine(db);

  // Idempotently grant the one-time starter allowance to existing users.
  await engine.grantStarter(viewer.id);

  const balance = await engine.getBalance(viewer.id);
  const credits = balance ?? 0;
  const tasksRemaining = studentTaskEstimates(credits);
  const estimatedCosts = studentTaskCostEstimates();

  const agentId = req.nextUrl.searchParams.get("agentId");
  let activeAgent: CreditBalanceResponse["activeAgent"] = null;

  if (agentId) {
    const [agent] = await db
      .select({ id: agents.id, name: agents.name, skills: agents.skills })
      .from(agents)
      .where(and(eq(agents.id, agentId), eq(agents.ownerId, viewer.id)))
      .limit(1);

    if (!agent) return jsonError("Agent not found.", 404);

    const agentKey = studentAgentKeyFromSkills(parseSkills(agent.skills));
    const cost = estimatedCosts[agentKey];
    activeAgent = {
      agentId: agent.id,
      agentKey,
      agentLabel: agent.name,
      taskLabel: cost.label,
      estimatedCredits: cost.estimatedCredits,
      minCredits: cost.minCredits,
      maxCredits: cost.maxCredits,
      tasksRemaining: tasksRemaining[agentKey],
    };
  }

  return NextResponse.json(
    {
      credits,
      starterAllowance: STARTER_CREDITS,
      tasksRemaining,
      estimatedCosts,
      // Agent creation and configuration are free for everyone.
      agentCreationCost: {
        estimatedCredits: 0,
        minCredits: 0,
        maxCredits: 0,
      },
      activeAgent,
    } satisfies CreditBalanceResponse,
    { headers: { "Cache-Control": "no-store" } }
  );
}
