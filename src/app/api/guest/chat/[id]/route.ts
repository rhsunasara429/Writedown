import { NextRequest, NextResponse } from "next/server";
import { getApiKey, jsonError } from "@/lib/api";
import { createMeasurementContext } from "@/lib/measurement";
import { runAgentMeasured } from "@/lib/runtime";
import { toAgent } from "@/lib/serialize";
import { recordExecution } from "@/lib/usage-recorder";
import type { Agent, ChatMessage } from "@/lib/types";
import { getDb } from "@/db";
import { getGuestFromRequest } from "@/lib/guest-auth";
import {
  agentCategoryFromSkills,
  chargeExecutionForMeasurement,
  Complexity,
  InsufficientCreditsError,
  requireMinimumBalance,
  studentTaskCostEstimateForSkills,
} from "@/lib/credits";
import {
  chargedCreditOutcome,
  insufficientCreditsOutcome,
} from "@/lib/credit-outcomes";
import { checkRateLimit, getGuestRateLimitConfig, RateLimitError } from "@/lib/rate-limit";

const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_CHARS = 24_000;

export async function POST(req: NextRequest) {
  let guestId: string | null = null;

  try {
    const guest = await getGuestFromRequest(req);
    if (!guest) {
      return jsonError("Invalid or missing guest session.", 401);
    }
    guestId = guest.guest.id;

    try {
      const rateLimitConfig = await getGuestRateLimitConfig("chat");
      checkRateLimit(guestId, "chat", rateLimitConfig);
    } catch (error) {
      if (error instanceof RateLimitError) {
        return jsonError(error.message, 429);
      }
    }
  } catch {
    return jsonError("Guest session unavailable.", 503);
  }

  const body = await req.json().catch(() => null);

  const agentData = body?.agent as Agent | null;
  const history = (body?.history ?? []) as ChatMessage[];
  const uploads = (body?.uploads ?? []) as Array<{ filename: string; content: string }>;
  const message = (body?.message ?? "").trim();

  if (!agentData) return jsonError("Agent data is required.", 400);
  if (!message) return jsonError("Write a message first.", 400);
  if (message.length > 8000) return jsonError("Message is too long.", 400);

  if (!Array.isArray(history)) return jsonError("Invalid conversation history.", 400);
  if (history.length > MAX_HISTORY_MESSAGES) {
    return jsonError("Conversation history is too long.", 400);
  }
  const historyChars = history.reduce((sum, m) => sum + (m.content?.length ?? 0), 0);
  if (historyChars > MAX_HISTORY_CHARS) {
    return jsonError("Conversation history is too long.", 400);
  }

  if (!Array.isArray(uploads) || uploads.length > 3) {
    return jsonError("Too many uploads.", 400);
  }
  for (const upload of uploads) {
    if (
      typeof upload.filename !== "string" ||
      upload.filename.length > 255
    ) {
      return jsonError("Invalid upload filename.", 400);
    }
    if (typeof upload.content !== "string" || upload.content.length > 6000) {
      return jsonError("Upload content is too large.", 400);
    }
  }

  const apiKey = await getApiKey();
  if (!apiKey) {
    return jsonError(
      "Writedown AI is temporarily unavailable. Please try again in a moment.",
      503
    );
  }

  // Create agent row for serialization (toAgent expects AgentRow with skills as JSON string)
  const agentRow = {
    id: agentData.id,
    ownerId: "guest",
    name: agentData.name,
    emoji: agentData.emoji || "\u{1F916}",
    tagline: agentData.tagline,
    instructions: agentData.instructions,
    skills: JSON.stringify(agentData.skills),
    theme: agentData.theme,
    createdAt: agentData.createdAt,
  };

  const agent = toAgent(agentRow);
  const context = createMeasurementContext({
    executionKind: "student_task",
    surface: "guest",
    agentSkills: agent.skills,
    agentInstructionsChars: agent.instructions.length,
    messageChars: message.length,
  });

  const db = await getDb();
  const estimate = studentTaskCostEstimateForSkills(agent.skills);

  // Pre-flight: reject if the guest cannot afford the estimated cost.
  // Gemini is never called when there are not enough credits.
  try {
    await requireMinimumBalance(db, guestId!, estimate.estimatedCredits);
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

  const measurement = await runAgentMeasured(
    {
      apiKey,
      agent,
      history,
      uploads,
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
    });
    return jsonError(
      measurement.error instanceof Error
        ? measurement.error.message
        : "The agent failed to respond.",
      502
    );
  }

  const now = Date.now();
  const messages: ChatMessage[] = [
    {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
      artifacts: [],
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      role: "assistant",
      content: measurement.reply,
      artifacts: measurement.artifacts,
      createdAt: now + 1,
    },
  ];

  await recordExecution({
    context,
    measurement,
    outcome: {
      taskSuccess: measurement.taskSuccess,
      responseDelivered: true,
      persistenceSuccess: null,
    },
  });

  // Deduct credits for the actual measured usage. Never charges on failure.
  let charge: Awaited<ReturnType<typeof chargeExecutionForMeasurement>>;
  try {
    charge = await chargeExecutionForMeasurement({
      db,
      userId: guestId!,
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

  return NextResponse.json({
    reply: measurement.reply,
    artifacts: measurement.artifacts,
    messages,
    credit: chargedCreditOutcome({
      charged: charge.charged,
      balanceAfter: charge.balanceAfter,
    }),
  });
}
