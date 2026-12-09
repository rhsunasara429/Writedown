import { z } from "zod";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  guest?: boolean;
  credits?: number;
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

export type GeminiCallType =
  | "chat"
  | "deck_design"
  | "report_design"
  | "agent_design";

export type GeminiErrorCategory =
  | "auth"
  | "rate_limit"
  | "unavailable"
  | "timeout"
  | "bad_request"
  | "empty_response"
  | "invalid_output"
  | "safety_block"
  | "network"
  | "aborted"
  | "internal"
  | "unknown";

/** Token metadata returned by one failed model attempt. */
export interface GeminiAttemptUsage {
  promptTokens: number | null;
  candidatesTokens: number | null;
  totalTokens: number | null;
  cachedTokens: number | null;
  thoughtsTokens: number | null;
  usageAvailable: boolean;
}

export interface GeminiAttemptDetail {
  model: string;
  /** Short, sanitized description. Never contains the API key or response body. */
  error: string;
  errorCategory: GeminiErrorCategory;
  httpStatus: number | null;
  durationMs: number;
  /** Present when a failed attempt still returned usage metadata. */
  usage?: GeminiAttemptUsage | null;
}

// Usage from a single successful Gemini API call. Token counts are null when
// Gemini did not report them, so unavailable usage is never mistaken for zero.
// Failed model attempts are kept separately in `attempts` and never contribute
// to this call's token counts.
export interface GeminiUsage {
  model: string;
  promptTokens: number | null;
  candidatesTokens: number | null;
  totalTokens: number | null;
  cachedTokens: number | null;
  /** True when Gemini returned at least one core token count. */
  usageAvailable: boolean;
  fallbackAttempts: string[];
  executionId?: string;
  callType?: GeminiCallType;
  callIndex?: number;
  durationMs?: number;
  attempts?: GeminiAttemptDetail[];
  thoughtsTokens?: number | null;
  cachedTokensAvailable?: boolean;
  finishReason?: string | null;
  blockReason?: string | null;
  modelVersion?: string | null;
  /** Set for design/agent-creation calls after output parsing. */
  outputValid?: boolean | null;
  /** Length of the text parts returned by Gemini, never their content. */
  responseChars?: number | null;
}

/** A logical Gemini call that never produced a usable response. */
export interface GeminiFailedCall {
  callIndex: number;
  callType: GeminiCallType;
  attempts: GeminiAttemptDetail[];
  durationMs: number;
  errorCategory: GeminiErrorCategory;
  httpStatus: number | null;
  /** Last failed attempt that returned token metadata, if any. */
  usage?: GeminiUsage;
}

export interface ExecutionOutputShape {
  /** Total slides including the generated cover, when a deck was produced. */
  slides?: number;
  /** Content slides in the deck spec, excluding the cover. */
  contentSlides?: number;
  /** Total slide count explicitly requested by the student, including cover. */
  requestedSlides?: number;
  /** Whether the produced deck met the requested slide count. */
  countSatisfied?: boolean;
  sections?: number;
  paragraphs?: number;
  /** Words in generated report artifacts. */
  words?: number;
  references?: number;
  bullets?: number;
  notes?: number;
  /** Unique links in the chat reply. */
  links?: number;
  /** Words in the chat reply, measured for text-only tasks. */
  replyWords?: number;
  skills?: Skill[];
}

export type ReplySource =
  | "model"
  | "artifact_fallback"
  | "error_fallback";

export interface ExecutionMetrics {
  steps: number;
  toolCalls: number;
  toolErrors: number;
  searchCalls: number;
  searchResults: number;
  replySource: ReplySource;
  hitStepLimit: boolean;
  historyMessages: number;
  historyChars: number;
  uploadCount: number;
  uploadChars: number;
  messageChars: number;
  agentInstructionsChars: number;
  replyChars: number;
  replyWords: number;
  outputShape: ExecutionOutputShape | null;
}

// Full measurement for one agent execution. `usage.calls` contains successful
// Gemini calls; `failedCalls` contains logical calls that never produced a
// usable response. Both are preserved when the execution fails part-way.
export interface ExecutionMeasurement {
  executionId: string;
  ok: boolean;
  taskSuccess: boolean;
  reply: string | null;
  artifacts: Artifact[];
  usage: AgentExecutionUsage;
  failedCalls: GeminiFailedCall[];
  error: unknown;
  durationMs: number;
  metrics: ExecutionMetrics;
}

// Aggregated usage for one complete agent execution (chat loop plus any
// design generation triggered by tools). Totals are null when any contributing
// call lacks the corresponding count, so partial data is never presented as a
// complete total. usageComplete covers the core prompt/candidates/total counts;
// cached and thinking tokens remain optional metadata with their own coverage
// flags.
export interface AgentExecutionUsage {
  calls: GeminiUsage[];
  totalPromptTokens: number | null;
  totalCandidatesTokens: number | null;
  totalTokens: number | null;
  totalCachedTokens: number | null;
  totalThoughtsTokens: number | null;
  usageComplete: boolean;
  cachedUsageComplete: boolean;
  thoughtsUsageComplete: boolean;
  /** Successful calls with prompt + candidates + total all reported. */
  callsComplete: number;
  /** Calls where Gemini returned at least one core token count. */
  callsWithUsage: number;
  /** Calls where Gemini returned no core usage metadata. */
  callsWithoutUsage: number;
  modelBreakdown: Record<string, { calls: number; tokens: number | null }>;
}

export type MeasurementSource = "production" | "controlled_test";
export type MeasurementEnvironment =
  | "local"
  | "preview"
  | "production"
  | "test";
export type ExecutionKind = "student_task" | "agent_creation";
export type ExecutionSurface = "guest" | "authenticated" | "internal_test";

/** Requested output scope for controlled tests. Never contains student content. */
export interface RequestedScope {
  minWords?: number;
  maxWords?: number;
  minSlides?: number;
  maxSlides?: number;
  minSections?: number;
  maxSections?: number;
  minReferences?: number;
  minParagraphs?: number;
  minLinks?: number;
  requiredSkills?: Skill[];
}

export interface MeasurementContext {
  executionId: string;
  startedAt: number;
  source: MeasurementSource;
  environment: MeasurementEnvironment;
  executionKind: ExecutionKind;
  surface: ExecutionSurface;
  scenarioId?: string | null;
  complexity?: string | null;
  repetition?: number | null;
  batchId?: string | null;
  retryOf?: string | null;
  isWarmup?: boolean;
  requestedScope?: RequestedScope | null;
  agentSkills: Skill[];
  agentInstructionsChars?: number;
  messageChars?: number;
  historyMessages?: number;
  historyChars?: number;
  uploadCount?: number;
  uploadChars?: number;
}

export interface MeasurementOutcome {
  taskSuccess: boolean;
  responseDelivered: boolean;
  persistenceSuccess?: boolean | null;
  scopeSuccess?: boolean | null;
}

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

export const slideSchema = z.object({
  layout: z.enum(["bullets", "stat", "quote", "section"]).default("bullets"),
  kicker: z.string().optional(),
  title: z.string().min(1),
  bullets: z.array(z.string()).optional(),
  stat: z.object({ value: z.string(), label: z.string() }).optional(),
  quote: z.string().optional(),
  attribution: z.string().optional(),
  image_query: z.string().optional(),
  notes: z.string().optional(),
});

export const deckSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().default(""),
  kicker: z.string().default(""),
  theme: z.enum(THEMES).default("midnight"),
  cover_query: z.string().default(""),
  slides: z.array(slideSchema).min(1),
});

/** Response shape for the one repair call that tops up a short deck. */
export const deckRepairSchema = z.object({
  slides: z.array(slideSchema).min(1),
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