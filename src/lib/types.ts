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
  "flashcards",
  "quiz",
  "study_guide",
  "web",
  "chat",
] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_META: Record<
  Skill,
  { label: string; short: string; description: string }
> = {
  chat: {
    label: "Q&A Tutor",
    short: "Chat",
    description: "Explains concepts, solves problems step by step, and answers questions",
  },
  ppt: {
    label: "Slide Decks",
    short: "PPTX",
    description: "Designs & exports downloadable PowerPoint (.pptx) presentations",
  },
  report: {
    label: "Reports & Essays",
    short: "DOCX",
    description: "Writes structured academic reports with Word (.docx) & PDF/MD export",
  },
  flashcards: {
    label: "Flashcards",
    short: "Cards",
    description: "Builds interactive flip-card decks with mastery tracking & Anki export",
  },
  quiz: {
    label: "Practice Quizzes",
    short: "Quiz",
    description: "Generates interactive MCQ quizzes with instant grading & explanations",
  },
  study_guide: {
    label: "Study Guides",
    short: "Guide",
    description: "Creates concise cheat sheets, key formulas, definitions & exam tips",
  },
  web: {
    label: "Web Research",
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

export interface FlashcardItem {
  front: string;
  back: string;
  hint?: string;
  tag?: string;
}

export interface FlashcardsSpec {
  title: string;
  topic?: string;
  cards: FlashcardItem[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizSpec {
  title: string;
  topic?: string;
  questions: QuizQuestion[];
}

export interface StudyGuideSection {
  heading: string;
  summary: string;
  keyPoints: string[];
}

export interface StudyGuideSpec {
  title: string;
  overview: string;
  keyTerms: { term: string; definition: string }[];
  sections: StudyGuideSection[];
  examTips: string[];
}

export type Artifact =
  | { kind: "pptx"; deck: DeckSpec }
  | { kind: "docx"; report: ReportSpec }
  | { kind: "flashcards"; flashcards: FlashcardsSpec }
  | { kind: "quiz"; quiz: QuizSpec }
  | { kind: "study_guide"; studyGuide: StudyGuideSpec };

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

export const flashcardsSchema = z.object({
  title: z.string().min(1),
  topic: z.string().optional(),
  cards: z
    .array(
      z.object({
        front: z.string().min(1),
        back: z.string().min(1),
        hint: z.string().optional(),
        tag: z.string().optional(),
      })
    )
    .min(2),
});

export const quizSchema = z.object({
  title: z.string().min(1),
  topic: z.string().optional(),
  questions: z
    .array(
      z.object({
        question: z.string().min(1),
        options: z.array(z.string().min(1)).min(2).max(6),
        correctIndex: z.number().int().min(0),
        explanation: z.string().default(""),
      })
    )
    .min(1),
});

export const studyGuideSchema = z.object({
  title: z.string().min(1),
  overview: z.string().default(""),
  keyTerms: z
    .array(
      z.object({
        term: z.string().min(1),
        definition: z.string().min(1),
      })
    )
    .default([]),
  sections: z
    .array(
      z.object({
        heading: z.string().min(1),
        summary: z.string().default(""),
        keyPoints: z.array(z.string()).default([]),
      })
    )
    .min(1),
  examTips: z.array(z.string()).default([]),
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
