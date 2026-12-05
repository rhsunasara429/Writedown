import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agents, messages, uploads } from "@/db/schema";
import { getApiKey, jsonError } from "@/lib/api";
import { getViewer } from "@/lib/auth";
import {
  agentCategoryFromSkills,
  chargeExecutionForMeasurement,
  Complexity,
  InsufficientCreditsError,
  requireMinimumBalance,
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
  try {
    await requireMinimumBalance(db, viewer.id);
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      return jsonError(
        "You don't have enough credits for that task.",
        402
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
    return jsonError(
      measurement.error instanceof Error
        ? measurement.error.message
        : "The agent failed to respond.",
      502
    );
  }

  try {
    await chargeExecutionForMeasurement({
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
      return jsonError(
        "You don't have enough credits for that task.",
        402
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
    return jsonError(
      error instanceof Error ? error.message : "The agent failed to respond.",
      502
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
  });
}
