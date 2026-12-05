import type {
  ExecutionKind,
  ExecutionSurface,
  MeasurementContext,
  MeasurementEnvironment,
  MeasurementSource,
  RequestedScope,
  Skill,
} from "./types";

export function currentEnvironment(): MeasurementEnvironment {
  const configured = process.env.USAGE_MEASUREMENT_ENV;
  if (
    configured === "local" ||
    configured === "preview" ||
    configured === "production" ||
    configured === "test"
  ) {
    return configured;
  }
  return process.env.NODE_ENV === "production" ? "production" : "local";
}

export function createMeasurementContext(params: {
  executionKind: ExecutionKind;
  surface: ExecutionSurface;
  agentSkills: Skill[];
  agentInstructionsChars?: number;
  messageChars?: number;
  source?: MeasurementSource;
  environment?: MeasurementEnvironment;
  scenarioId?: string | null;
  complexity?: string | null;
  repetition?: number | null;
  batchId?: string | null;
  retryOf?: string | null;
  isWarmup?: boolean;
  requestedScope?: RequestedScope | null;
}): MeasurementContext {
  return {
    executionId: crypto.randomUUID(),
    startedAt: Date.now(),
    source: params.source ?? "production",
    environment: params.environment ?? currentEnvironment(),
    executionKind: params.executionKind,
    surface: params.surface,
    scenarioId: params.scenarioId ?? null,
    complexity: params.complexity ?? null,
    repetition: params.repetition ?? null,
    batchId: params.batchId ?? null,
    retryOf: params.retryOf ?? null,
    isWarmup: params.isWarmup ?? false,
    requestedScope: params.requestedScope ?? null,
    agentSkills: params.agentSkills,
    agentInstructionsChars: params.agentInstructionsChars,
    messageChars: params.messageChars,
  };
}
