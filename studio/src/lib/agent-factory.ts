import { geminiGenerate, parseJsonLoose } from "./gemini";
import { AgentSpec, agentSpecSchema } from "./types";

const FACTORY_PROMPT = `You design AI agents for college students. The student will describe the agent they want. Turn that description into a complete agent specification.

Return ONLY valid JSON:
{
  "name": "2-3 word agent name",
  "emoji": "one emoji that fits",
  "tagline": "one short line describing what it does",
  "instructions": "detailed instructions written in second person, 120-200 words, covering role, tone, how to handle requests, output preferences, and constraints",
  "skills": ["chat"],
  "theme": "midnight or light or sunset"
}

Skill options (choose only what fits):
- "ppt": creates downloadable PowerPoint decks
- "report": writes downloadable Word reports
- "web": searches the web for current information
- "chat": answers questions and explains concepts

Rules:
- Always include "chat" unless the agent only generates files.
- If the student mentions PPT, slides, or presentations, include "ppt".
- If they mention reports, assignments, or write-ups, include "report".
- If they need current information or research, include "web".
- The instructions must make the agent behave like a focused, useful study assistant.`;

export async function designAgent(apiKey: string, description: string): Promise<AgentSpec> {
  const parts = await geminiGenerate({
    apiKey,
    system: FACTORY_PROMPT,
    contents: [{ role: "user", parts: [{ text: description }] }],
    json: true,
    temperature: 0.7,
  });
  const text = parts.map((part) => part.text ?? "").join("");
  const parsed = agentSpecSchema.safeParse(parseJsonLoose(text));
  if (!parsed.success) {
    throw new Error("The agent designer returned an invalid spec. Try describing it a bit more clearly.");
  }
  return { ...parsed.data, emoji: parsed.data.emoji || "\u{1F916}" };
}
