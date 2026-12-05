import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents } from "@/db/schema";
import { designAgentMeasured } from "@/lib/agent-factory";
import { getApiKey, jsonError } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import {
  InsufficientCreditsError,
  chargeExecutionForMeasurement,
  requireMinimumBalance,
  type Complexity,
} from "@/lib/credits";
import { createMeasurementContext } from "@/lib/measurement";
import { toAgent } from "@/lib/serialize";
import type { ExecutionMeasurement, ExecutionMetrics } from "@/lib/types";
import { aggregateUsage } from "@/lib/usage-summary";
import { recordExecution } from "@/lib/usage-recorder";

export async function GET(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const db = await getDb();
  const rows = await db
    .select()
    .from(agents)
    .where(eq(agents.ownerId, viewer.id))
    .orderBy(desc(agents.createdAt));

  return NextResponse.json({ agents: rows.map(toAgent) });
}

export async function POST(req: NextRequest) {
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const apiKey = await getApiKey();
  if (!apiKey) {
    return jsonError(
      "Writedown AI is temporarily unavailable. Please try again in a moment.",
      503
    );
  }

  const body = (await req.json().catch(() => null)) as { description?: string } | null;
  const description = body?.description?.trim() ?? "";
  if (description.length < 10) {
    return jsonError("Describe your agent in a few more words.", 400);
  }

  const db = await getDb();
  try {
    await requireMinimumBalance(db, viewer.id);
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      return jsonError("You don't have enough credits for that task.", 402);
    }
    throw error;
  }
  const context = createMeasurementContext({
    executionKind: "agent_creation",
    surface: "authenticated",
    agentSkills: [],
    messageChars: description.length,
  });
  const result = await designAgentMeasured(apiKey, description, {
    executionId: context.executionId,
    callType: "agent_design",
    callIndex: 0,
  });

  // Build measurement
  const metrics: ExecutionMetrics = {
    steps: 1,
    toolCalls: 0,
    toolErrors: 0,
    searchCalls: 0,
    searchResults: 0,
    replySource: "model",
    hitStepLimit: false,
    historyMessages: 0,
    historyChars: 0,
    uploadCount: 0,
    uploadChars: 0,
    messageChars: description.length,
    agentInstructionsChars: result.spec?.instructions.length ?? 0,
    replyChars: 0,
    replyWords: 0,
    outputShape: result.spec ? { skills: result.spec.skills } : null,
  };
  const measurement: ExecutionMeasurement = {
    executionId: context.executionId,
    ok: result.ok,
    taskSuccess: result.ok,
    reply: null,
    artifacts: [],
    usage: aggregateUsage(result.usage ? [result.usage] : []),
    failedCalls: result.failedCalls,
    error: result.error,
    durationMs: result.durationMs,
    metrics,
  };

  if (!result.ok || !result.spec) {
    await recordExecution({
      context,
      measurement,
      outcome: {
        taskSuccess: false,
        responseDelivered: false,
        persistenceSuccess: null,
      },
      error: result.error,
      db,
    });
    return jsonError(
      result.error instanceof Error
        ? result.error.message
        : "Could not create the agent.",
      502
    );
  }

  try {
    await chargeExecutionForMeasurement({
      db,
      userId: viewer.id,
      executionId: context.executionId,
      usage: measurement.usage,
      agentCategory: "agent_design",
      complexity: (context.complexity ?? null) as Complexity | null,
      reason: "Agent design",
    });
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      await recordExecution({
        context,
        measurement,
        outcome: {
          taskSuccess: false,
          responseDelivered: false,
          persistenceSuccess: null,
        },
        error: measurement.error,
        db,
      });
      return jsonError("You don't have enough credits for that task.", 402);
    }
    throw error;
  }

  const spec = result.spec;
  const row = {
    id: crypto.randomUUID(),
    ownerId: viewer.id,
    name: spec.name,
    emoji: spec.emoji,
    tagline: spec.tagline,
    instructions: spec.instructions,
    skills: JSON.stringify(spec.skills),
    theme: spec.theme,
    createdAt: Date.now(),
  };

  try {
    await db.insert(agents).values(row);
  } catch (error) {
    await recordExecution({
      context: {
        ...context,
        agentSkills: spec.skills,
        agentInstructionsChars: spec.instructions.length,
      },
      measurement,
      outcome: {
        taskSuccess: true,
        responseDelivered: false,
        persistenceSuccess: false,
      },
      error,
      db,
    });
    return jsonError(
      error instanceof Error ? error.message : "Could not create the agent.",
      502
    );
  }

  await recordExecution({
    context: {
      ...context,
      agentSkills: spec.skills,
      agentInstructionsChars: spec.instructions.length,
    },
    measurement,
    outcome: {
      taskSuccess: true,
      responseDelivered: true,
      persistenceSuccess: true,
    },
    db,
  });

  return NextResponse.json({ agent: toAgent(row) });
}
