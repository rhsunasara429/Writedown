import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { z } from "zod";
import { getDb } from "@/db";
import { designAgentMeasured } from "@/lib/agent-factory";
import { getApiKey } from "@/lib/api";
import {
  createMeasurementContext,
  currentEnvironment,
} from "@/lib/measurement";
import { runAgentMeasured } from "@/lib/runtime";
import { SKILLS, THEMES } from "@/lib/types";
import type {
  Agent,
  ExecutionMeasurement,
  ExecutionMetrics,
} from "@/lib/types";
import { aggregateUsage, evaluateScope } from "@/lib/usage-summary";
import { recordExecution } from "@/lib/usage-recorder";

const MAX_BODY_BYTES = 128 * 1024;

const scopeSchema = z
  .object({
    minWords: z.number().int().min(0).max(100000).optional(),
    maxWords: z.number().int().min(0).max(100000).optional(),
    minSlides: z.number().int().min(0).max(200).optional(),
    maxSlides: z.number().int().min(0).max(200).optional(),
    minSections: z.number().int().min(0).max(200).optional(),
    maxSections: z.number().int().min(0).max(200).optional(),
    minReferences: z.number().int().min(0).max(500).optional(),
    minParagraphs: z.number().int().min(0).max(1000).optional(),
    minLinks: z.number().int().min(0).max(200).optional(),
    requiredSkills: z.array(z.enum(SKILLS)).max(4).optional(),
  })
  .strict();

const agentSchema = z
  .object({
    name: z.string().min(1).max(60),
    emoji: z.string().max(16).optional(),
    tagline: z.string().max(200).optional(),
    instructions: z.string().min(20).max(4000),
    skills: z.array(z.enum(SKILLS)).min(1).max(4),
    theme: z.enum(THEMES).optional(),
  })
  .strict();

const historySchema = z
  .array(
    z
      .object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(8000),
      })
      .strict()
  )
  .max(12);

const uploadsSchema = z
  .array(
    z
      .object({
        filename: z.string().min(1).max(200),
        content: z.string().max(20000),
      })
      .strict()
  )
  .max(3);

const baseSchema = z
  .object({
    scenarioId: z.string().min(1).max(64),
    complexity: z
      .enum(["simple", "moderate", "large", "intensive"])
      .optional(),
    repetition: z.number().int().min(0).max(1000).optional(),
    batchId: z.string().min(1).max(64).optional(),
    retryOf: z.string().max(64).optional(),
    isWarmup: z.boolean().optional(),
    requestedScope: scopeSchema.optional(),
  })
  .strict();

const studentTaskSchema = baseSchema
  .extend({
    kind: z.literal("student_task"),
    agent: agentSchema,
    message: z.string().min(1).max(8000),
    history: historySchema.optional(),
    uploads: uploadsSchema.optional(),
  })
  .strict();

const agentCreationSchema = baseSchema
  .extend({
    kind: z.literal("agent_creation"),
    description: z.string().min(10).max(4000),
  })
  .strict();

const requestSchema = z.discriminatedUnion("kind", [
  studentTaskSchema,
  agentCreationSchema,
]);

type TestRequest = z.infer<typeof requestSchema>;

async function readEnv(name: string): Promise<string> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const value = (env as unknown as Record<string, unknown>)[name];
    if (typeof value === "string") return value.trim();
  } catch {
    // Fall through to process.env for local runs.
  }
  return (process.env[name] ?? "").trim();
}

function bearerToken(req: NextRequest): string {
  const header = req.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function notFound(): NextResponse {
  return new NextResponse("Not found", { status: 404 });
}

function buildAgent(input: z.infer<typeof agentSchema>): Agent {
  return {
    id: "usage-test-agent",
    name: input.name,
    emoji: input.emoji || "\u{1F916}",
    tagline: input.tagline ?? "",
    instructions: input.instructions,
    skills: input.skills,
    theme: input.theme ?? "midnight",
    createdAt: 0,
  };
}

async function handleStudentTask(
  request: Extract<TestRequest, { kind: "student_task" }>,
  context: ReturnType<typeof createMeasurementContext>
): Promise<NextResponse> {
  const apiKey = await getApiKey();
  if (!apiKey) {
    return NextResponse.json({ error: "AI unavailable." }, { status: 503 });
  }

  const agent = buildAgent(request.agent);
  const measurement = await runAgentMeasured(
    {
      apiKey,
      agent,
      history: request.history ?? [],
      uploads: request.uploads ?? [],
      message: request.message,
    },
    context
  );
  const scopeSuccess = evaluateScope(
    measurement.metrics.outputShape,
    request.requestedScope ?? null
  );

  let db;
  try {
    db = await getDb();
  } catch {
    db = undefined;
  }

  await recordExecution({
    context,
    measurement,
    outcome: {
      taskSuccess: measurement.taskSuccess,
      responseDelivered: measurement.ok,
      persistenceSuccess: null,
      scopeSuccess,
    },
    error: measurement.ok ? undefined : measurement.error,
    db,
  });

  return NextResponse.json({
    executionId: context.executionId,
    ok: measurement.ok,
    taskSuccess: measurement.taskSuccess,
    scopeSuccess,
    shape: measurement.metrics.outputShape,
  });
}

async function handleAgentCreation(
  request: Extract<TestRequest, { kind: "agent_creation" }>,
  context: ReturnType<typeof createMeasurementContext>
): Promise<NextResponse> {
  const apiKey = await getApiKey();
  if (!apiKey) {
    return NextResponse.json({ error: "AI unavailable." }, { status: 503 });
  }

  const result = await designAgentMeasured(apiKey, request.description, {
    executionId: context.executionId,
    callType: "agent_design",
    callIndex: 0,
  });

  const metrics: ExecutionMetrics = {
    steps: 1,
    toolCalls: 0,
    toolErrors: 0,
    searchCalls: 0,
    searchResults: 0,
    replySource: "model",
    hitStepLimit: false,
    historyMessages: 0,
    historyChars: 0,
    uploadCount: 0,
    uploadChars: 0,
    messageChars: request.description.length,
    agentInstructionsChars: result.spec?.instructions.length ?? 0,
    replyChars: 0,
    replyWords: 0,
    outputShape: result.spec ? { skills: result.spec.skills } : null,
  };
  const measurement: ExecutionMeasurement = {
    executionId: context.executionId,
    ok: result.ok,
    taskSuccess: result.ok,
    reply: null,
    artifacts: [],
    usage: aggregateUsage(result.usage ? [result.usage] : []),
    failedCalls: result.failedCalls,
    error: result.error,
    durationMs: result.durationMs,
    metrics,
  };
  const scopeSuccess = evaluateScope(
    result.spec ? { skills: result.spec.skills } : null,
    request.requestedScope ?? null
  );
  const measuredContext = {
    ...context,
    agentSkills: result.spec?.skills ?? [],
    agentInstructionsChars: result.spec?.instructions.length ?? 0,
  };

  let db;
  try {
    db = await getDb();
  } catch {
    db = undefined;
  }

  await recordExecution({
    context: measuredContext,
    measurement,
    outcome: {
      taskSuccess: result.ok,
      responseDelivered: result.ok,
      persistenceSuccess: null,
      scopeSuccess,
    },
    error: result.error,
    db,
  });

  return NextResponse.json({
    executionId: context.executionId,
    ok: result.ok,
    taskSuccess: result.ok,
    scopeSuccess,
    shape: result.spec ? { skills: result.spec.skills } : null,
  });
}

export async function POST(req: NextRequest) {
  const token = await readEnv("USAGE_TEST_TOKEN");
  const environment = await readEnv("USAGE_TEST_ENV");
  if (
    !token ||
    (environment !== "local" && environment !== "staging") ||
    currentEnvironment() === "production"
  ) {
    return notFound();
  }
  if (!safeEqual(bearerToken(req), token)) {
    return notFound();
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  }

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const request = parsed.data;

  const context = createMeasurementContext({
    executionKind: request.kind,
    surface: "internal_test",
    source: "controlled_test",
    environment: "test",
    scenarioId: request.scenarioId,
    complexity: request.complexity ?? null,
    repetition: request.repetition ?? null,
    batchId: request.batchId ?? null,
    retryOf: request.retryOf ?? null,
    isWarmup: request.isWarmup ?? false,
    requestedScope: request.requestedScope ?? null,
    agentSkills:
      request.kind === "student_task" ? request.agent.skills : [],
    agentInstructionsChars:
      request.kind === "student_task"
        ? request.agent.instructions.length
        : 0,
    messageChars:
      request.kind === "student_task"
        ? request.message.length
        : request.description.length,
  });

  try {
    if (request.kind === "student_task") {
      return await handleStudentTask(request, context);
    }
    return await handleAgentCreation(request, context);
  } catch {
    return NextResponse.json(
      { error: "Internal test execution failed." },
      { status: 500 }
    );
  }
}
