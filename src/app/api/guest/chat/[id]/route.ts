import { NextRequest, NextResponse } from "next/server";
import { getApiKey, jsonError } from "@/lib/api";
import { runAgent } from "@/lib/runtime";
import { toAgent } from "@/lib/serialize";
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

  try {
    const result = await runAgent({
      apiKey,
      agent: toAgent(agentRow),
      history,
      uploads,
      message,
    });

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
        content: result.reply,
        artifacts: result.artifacts,
        createdAt: now + 1,
      },
    ];

    return NextResponse.json({ ...result, messages });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "The agent failed to respond.",
      502
    );
  }
}