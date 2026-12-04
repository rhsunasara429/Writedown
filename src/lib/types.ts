import { z } from "zod";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  guest?: boolean;
}

export type SettingsTab = "account" | "appearance" | "ai" | "data";

export const SKILLS = [
  "ppt",
  "report",
  "chat",
  "web",
] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_META: Record<
  Skill,
  { label: string; short: string; description: string }
> = {
  chat: {
    label: "Study Assistant",
    short: "Chat",
    description: "Explains concepts, solves problems step by step, and answers questions",
  },
  ppt: {
    label: "PPT Builder",
    short: "PPTX",
    description: "Designs & exports downloadable PowerPoint (.pptx) presentations",
  },
  report: {
    label: "Report Builder",
    short: "DOCX",
    description: "Writes structured academic reports with Word (.docx) export",
  },
  web: {
    label: "Research Assistant",
    short: "Web",
    description: "Searches the web for recent facts, statistics, and references",
  },
};

export const THEMES = ["midnight", "light", "sunset"] as const;
export type ThemeName = (typeof THEMES)[number];

export interface AgentSpec {
  name: string;
  emoji: string;
  tagline: string;
  instructions: string;
  skills: Skill[];
  theme: ThemeName;
}

export interface Agent extends AgentSpec {
  id: string;
  createdAt: number;
}

export interface SlideSpec {
  layout: "bullets" | "stat" | "quote" | "section";
  kicker?: string;
  title: string;
  bullets?: string[];
  stat?: { value: string; label: string };
  quote?: string;
  attribution?: string;
  image_query?: string;
  notes?: string;
}

export interface DeckSpec {
  title: string;
  subtitle?: string;
  kicker?: string;
  theme?: ThemeName;
  cover_query?: string;
  slides: SlideSpec[];
}

export interface ReportSpec {
  title: string;
  sections: { heading: string; paragraphs: string[] }[];
}

export type Artifact =
  | { kind: "pptx"; deck: DeckSpec }
  | { kind: "docx"; report: ReportSpec };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  artifacts: Artifact[];
  createdAt: number;
}

export interface UploadRecord {
  id: string;
  filename: string;
  createdAt: number;
  charCount?: number;
  agentId?: string;
  agentName?: string;
  agentEmoji?: string;
  content?: string; // Only populated for guest uploads (stored in memory)
}

export const agentSpecSchema = z.object({
  name: z.string().min(1).max(60),
  emoji: z.string().max(16).default(""),
  tagline: z.string().max(200).default(""),
  instructions: z.string().min(20).max(4000),
  skills: z.array(z.enum(SKILLS)).default(["chat"]),
  theme: z.enum(THEMES).default("midnight"),
});

export const deckSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().default(""),
  kicker: z.string().default(""),
  theme: z.enum(THEMES).default("midnight"),
  cover_query: z.string().default(""),
  slides: z
    .array(
      z.object({
        layout: z.enum(["bullets", "stat", "quote", "section"]).default("bullets"),
        kicker: z.string().optional(),
        title: z.string().min(1),
        bullets: z.array(z.string()).optional(),
        stat: z.object({ value: z.string(), label: z.string() }).optional(),
        quote: z.string().optional(),
        attribution: z.string().optional(),
        image_query: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export const reportSchema = z.object({
  title: z.string().min(1),
  sections: z
    .array(
      z.object({
        heading: z.string().min(1),
        paragraphs: z.array(z.string()).default([]),
      })
    )
    .min(1),
});

export function parseSkills(raw: string): Skill[] {
  try {
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return ["chat"];
    const valid = value.filter((item): item is Skill => SKILLS.includes(item));
    return valid.length ? valid : ["chat"];
  } catch {
    return ["chat"];
  }
}