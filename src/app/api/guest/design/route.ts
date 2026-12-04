import { NextRequest, NextResponse } from "next/server";
import { getApiKey, jsonError } from "@/lib/api";
import { designAgent } from "@/lib/agent-factory";
import { toAgent } from "@/lib/serialize";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { description?: string } | null;
  const description = body?.description?.trim() ?? "";
  if (description.length < 10) {
    return jsonError("Describe your agent in a few more words.", 400);
  }

  const apiKey = await getApiKey();
  if (!apiKey) {
    return jsonError(
      "Writedown AI is temporarily unavailable. Please try again in a moment.",
      503
    );
  }

  try {
    const spec = await designAgent(apiKey, description);
    const row = {
      id: crypto.randomUUID(),
      ownerId: "guest",
      name: spec.name,
      emoji: spec.emoji,
      tagline: spec.tagline,
      instructions: spec.instructions,
      skills: JSON.stringify(spec.skills),
      theme: spec.theme,
      createdAt: Date.now(),
    };
    return NextResponse.json({ agent: toAgent(row) });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not create the agent.",
      502
    );
  }
}