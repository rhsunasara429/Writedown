import type { InferSelectModel } from "drizzle-orm";
import { agents, messages } from "@/db/schema";
import { Agent, ChatMessage, ThemeName, parseSkills } from "./types";

export type AgentRow = InferSelectModel<typeof agents>;
export type MessageRow = InferSelectModel<typeof messages>;

const THEME_NAMES: ThemeName[] = ["midnight", "light", "sunset"];

export function toAgent(row: AgentRow): Agent {
  const theme = THEME_NAMES.includes(row.theme as ThemeName)
    ? (row.theme as ThemeName)
    : "midnight";
  return {
    id: row.id,
    name: row.name,
    emoji: row.emoji || "\u{1F916}",
    tagline: row.tagline,
    instructions: row.instructions,
    skills: parseSkills(row.skills),
    theme,
    createdAt: row.createdAt,
  };
}

export function toMessage(row: MessageRow): ChatMessage {
  let artifacts: ChatMessage["artifacts"] = [];
  try {
    const parsed = JSON.parse(row.artifacts);
    if (Array.isArray(parsed)) artifacts = parsed;
  } catch {
    artifacts = [];
  }
  return {
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    artifacts,
    createdAt: row.createdAt,
  };
}
