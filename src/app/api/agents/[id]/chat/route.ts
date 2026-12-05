import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { getApiKey, jsonError } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import {
  chargedCreditOutcome,
  insufficientCreditsOutcome,
  notChargedCreditOutcome,
  refundPendingCreditOutcome,
  refundedCreditOutcome,
} from "@/lib/credit-outcomes";
import {
  agentCategoryFromSkills,
  chargeExecutionForMeasurement,
  Complexity,
  createCreditEngine,
  InsufficientCreditsError,
  refundExecutionCharge,
  requireMinimumBalance,
  studentTaskCostEstimateForSkills,
} from "@/lib/credits";
import { createMeasurementContext } from "@/lib/measurement";
import { runAgentMeasured } from "@/lib/runtime";
import { toAgent } from "@/lib/serialize";
import { recordExecution } from "@/lib/usage-recorder";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const viewer = await getViewer(req);
  if (!viewer) return jsonError("Sign in to continue.", 401);

  const apiKey = await getApiKey();
  if (!apiKey) {
    return jsonError(
      "Writedown AI is temporarily unavailable. Please try again in a moment.",
      503
    );
  }

  const body = (await req.json().catch(() => null)) as { message?: string } | null;
  const message = body?.message?.trim() ?? "";
  if (!message) return jsonError("Write a message first.", 400);
  if (message.length > 8000) return jsonError("Message is too long.", 400);

  const db = await getDb();
  const [agentRow] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.ownerId, viewer.id)));
  if (!agentRow) return jsonError("Agent not found.", 404);

  const historyRows = await db
    .select()
    .from(messages)
    .where(eq(messages.agentId, id))
    .orderBy(desc(messages.createdAt))
    .limit(12);
  const history = historyRows.reverse().map((row) => ({
    role: row.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: row.content,
  }));

  const uploadRows = await db
    .select()
    .from(uploads)
    .where(eq(uploads.agentId, id))
    .orderBy(desc(uploads.createdAt))
    .limit(3);

  const agent = toAgent(agentRow);
  const uploadInputs = uploadRows.map((upload) => ({
    filename: upload.filename,
    content: upload.content,
  }));
  const estimate = studentTaskCostEstimateForSkills(agent.skills);

  try {
    await requireMinimumBalance(db, viewer.id, estimate.estimatedCredits);
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      const credit = insufficientCreditsOutcome({
        requiredCredits: error.requiredCredits,
        availableCredits: error.availableCredits,
      });
      return NextResponse.json(
        {
          error: credit.message,
          code: "INSUFFICIENT_CREDITS",
          credit,
        },
        { status: 402 }
      );
    }
    throw error;
  }

  const context = createMeasurementContext({
    executionKind: "student_task",
    surface: "authenticated",
    agentSkills: agent.skills,
    agentInstructionsChars: agent.instructions.length,
    messageChars: message.length,
  });

  const measurement = await runAgentMeasured(
    {
      apiKey,
      agent,
      history,
      uploads: uploadInputs,
      message,
    },
    context
  );

  if (!measurement.ok || measurement.reply === null) {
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
    const engine = await createCreditEngine(db);
    const credit = notChargedCreditOutcome({
      balanceAfter: await engine.getBalance(viewer.id),
    });
    return NextResponse.json(
      {
        error: credit.message,
        code: "TASK_FAILED",
        credit,
      },
      { status: 502 }
    );
  }

  let charge: Awaited<ReturnType<typeof chargeExecutionForMeasurement>>;
  try {
    charge = await chargeExecutionForMeasurement({
      db,
      userId: viewer.id,
      executionId: context.executionId,
      usage: measurement.usage,
      agentCategory: agentCategoryFromSkills(agent.skills),
      complexity: (context.complexity ?? null) as Complexity | null,
      reason: `${agent.name} task`,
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
      const credit = insufficientCreditsOutcome({
        requiredCredits: error.requiredCredits,
        availableCredits: error.availableCredits,
      });
      return NextResponse.json(
        {
          error: credit.message,
          code: "INSUFFICIENT_CREDITS",
          credit,
        },
        { status: 402 }
      );
    }
    throw error;
  }

  const now = Date.now();
  try {
    await db.insert(messages).values([
      {
        id: crypto.randomUUID(),
        agentId: id,
        role: "user",
        content: message,
        artifacts: "[]",
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        agentId: id,
        role: "assistant",
        content: measurement.reply,
        artifacts: JSON.stringify(measurement.artifacts),
        createdAt: now + 1,
      },
    ]);
  } catch (error) {
    let credit = notChargedCreditOutcome({ balanceAfter: charge.balanceAfter });
    if (charge.charged > 0) {
      try {
        const refund = await refundExecutionCharge({
          db,
          userId: viewer.id,
          executionId: context.executionId,
          amount: charge.charged,
          reason: "Automatic refund: task could not be delivered",
          agentCategory: agentCategoryFromSkills(agent.skills),
          complexity: (context.complexity ?? null) as Complexity | null,
        });
        credit = refundedCreditOutcome({
          charged: charge.charged,
          refunded: refund.charged,
          balanceAfter: refund.balanceAfter,
        });
      } catch {
        const engine = await createCreditEngine(db);
        credit = refundPendingCreditOutcome({
          charged: charge.charged,
          balanceAfter: await engine.getBalance(viewer.id),
        });
      }
    }

    await recordExecution({
      context,
      measurement,
      outcome: {
        taskSuccess: measurement.taskSuccess,
        responseDelivered: false,
        persistenceSuccess: false,
      },
      error,
      db,
    });
    return NextResponse.json(
      {
        error: credit.message,
        code: "TASK_NOT_DELIVERED",
        credit,
      },
      { status: 502 }
    );
  }

  await recordExecution({
    context,
    measurement,
    outcome: {
      taskSuccess: measurement.taskSuccess,
      responseDelivered: true,
      persistenceSuccess: true,
    },
    db,
  });

  return NextResponse.json({
    reply: measurement.reply,
    artifacts: measurement.artifacts,
    credit: chargedCreditOutcome({
      charged: charge.charged,
      balanceAfter: charge.balanceAfter,
    }),
  });
}
