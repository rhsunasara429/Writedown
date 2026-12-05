import { NextRequest, NextResponse } from "next/server";
import { getApiKey, jsonError } from "@/lib/api";
import { createMeasurementContext } from "@/lib/measurement";
import { runAgentMeasured } from "@/lib/runtime";
import { toAgent } from "@/lib/serialize";
import { recordExecution } from "@/lib/usage-recorder";
import type { Agent, ChatMessage } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);

  const agentData = body?.agent as Agent | null;
  const history = (body?.history ?? []) as ChatMessage[];
  const uploads = (body?.uploads ?? []) as Array<{ filename: string; content: string }>;
  const message = (body?.message ?? "").trim();

  if (!agentData) return jsonError("Agent data is required.", 400);
  if (!message) return jsonError("Write a message first.", 400);
  if (message.length > 8000) return jsonError("Message is too long.", 400);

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

  return NextResponse.json({
    reply: measurement.reply,
    artifacts: measurement.artifacts,
    messages,
  });
}