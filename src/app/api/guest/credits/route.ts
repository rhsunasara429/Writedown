import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { jsonError } from "@/lib/api";
import {
  createCreditEngine,
  studentTaskCostEstimates,
  studentTaskEstimates,
  studentAgentKeyFromSkills,
} from "@/lib/credits";
import {
  getGuestFromRequest,
  GUEST_STARTER_CREDITS,
} from "@/lib/guest-auth";
import type { CreditBalanceResponse } from "@/lib/credit-types";
import type { Skill } from "@/lib/types";

export const dynamic = "force-dynamic";

const SKILL_VALUES = new Set<string>(["chat", "web", "ppt", "report"]);

function parseSkillsParam(raw: string | null): Skill[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter((value): value is Skill => SKILL_VALUES.has(value));
}

export async function GET(req: NextRequest) {
  const session = await getGuestFromRequest(req);
  if (!session) return jsonError("No guest session found.", 401);

  const db = await getDb();
  const engine = await createCreditEngine(db);
  const [credits, transactions] = await Promise.all([
    engine.getBalance(session.guest.id),
    engine.listTransactions(session.guest.id, 100),
  ]);

  const balance = credits ?? 0;
  const tasksRemaining = studentTaskEstimates(balance);
  const estimatedCosts = studentTaskCostEstimates();

  let activeAgent: CreditBalanceResponse["activeAgent"] = null;
  const skillsParam = req.nextUrl.searchParams.get("skills");
  const skills = parseSkillsParam(skillsParam);
  if (skills.length > 0) {
    const agentKey = studentAgentKeyFromSkills(skills);
    const cost = estimatedCosts[agentKey];
    activeAgent = {
      agentId: req.nextUrl.searchParams.get("agentId") ?? "",
      agentKey,
      agentLabel: req.nextUrl.searchParams.get("agentName") ?? "Guest agent",
      taskLabel: cost.label,
      estimatedCredits: cost.estimatedCredits,
      minCredits: cost.minCredits,
      maxCredits: cost.maxCredits,
      tasksRemaining: tasksRemaining[agentKey],
    };
  }

  return NextResponse.json(
    {
      guest: session.guest,
      credits: balance,
      starterAllowance: GUEST_STARTER_CREDITS,
      tasksRemaining,
      estimatedCosts,
      // Agent creation and configuration are free for everyone, including guests.
      agentCreationCost: {
        estimatedCredits: 0,
        minCredits: 0,
        maxCredits: 0,
      },
      activeAgent,
      transactions,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}