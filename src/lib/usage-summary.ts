import { getGeminiFailureFromError } from "./gemini";
import type {
  AgentExecutionUsage,
  Artifact,
  ExecutionOutputShape,
  GeminiErrorCategory,
  GeminiUsage,
  ReplySource,
  RequestedScope,
  Skill,
} from "./types";

export function sumTokenCounts(values: (number | null)[]): number | null {
  let total = 0;
  for (const value of values) {
    if (value === null) return null;
    total += value;
  }
  return total;
}

export function hasCompleteUsage(call: GeminiUsage): boolean {
  return (
    call.promptTokens !== null &&
    call.candidatesTokens !== null &&
    call.totalTokens !== null
  );
}

export function aggregateUsage(calls: GeminiUsage[]): AgentExecutionUsage {
  const modelCalls = new Map<string, GeminiUsage[]>();
  for (const call of calls) {
    const list = modelCalls.get(call.model);
    if (list) {
      list.push(call);
    } else {
      modelCalls.set(call.model, [call]);
    }
  }

  const modelBreakdown: AgentExecutionUsage["modelBreakdown"] = {};
  for (const [model, modelCallList] of modelCalls) {
    modelBreakdown[model] = {
      calls: modelCallList.length,
      tokens: sumTokenCounts(modelCallList.map((call) => call.totalTokens)),
    };
  }

  const hasCalls = calls.length > 0;
  return {
    calls: [...calls],
    totalPromptTokens: hasCalls
      ? sumTokenCounts(calls.map((call) => call.promptTokens))
      : null,
    totalCandidatesTokens: hasCalls
      ? sumTokenCounts(calls.map((call) => call.candidatesTokens))
      : null,
    totalTokens: hasCalls
      ? sumTokenCounts(calls.map((call) => call.totalTokens))
      : null,
    totalCachedTokens: hasCalls
      ? sumTokenCounts(calls.map((call) => call.cachedTokens))
      : null,
    totalThoughtsTokens: hasCalls
      ? sumTokenCounts(calls.map((call) => call.thoughtsTokens ?? null))
      : null,
    usageComplete: hasCalls && calls.every(hasCompleteUsage),
    cachedUsageComplete:
      hasCalls && calls.every((call) => call.cachedTokens !== null),
    thoughtsUsageComplete:
      hasCalls && calls.every((call) => call.thoughtsTokens !== null),
    callsComplete: calls.filter(hasCompleteUsage).length,
    callsWithUsage: calls.filter((call) => call.usageAvailable).length,
    callsWithoutUsage: calls.filter((call) => !call.usageAvailable).length,
    modelBreakdown,
  };
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function countLinks(text: string): number {
  const matches = text.match(/https?:\/\/[^\s)\]}>"']+/g) ?? [];
  return new Set(matches).size;
}

/**
 * Builds output-shape metrics without retaining any generated content. Counts
 * are derived from artifact structure and the reply text.
 */
export function outputShapeFromArtifacts(
  artifacts: Artifact[],
  reply = ""
): ExecutionOutputShape | null {
  const shape: ExecutionOutputShape = {};
  let hasArtifact = false;

  for (const artifact of artifacts) {
    if (artifact.kind === "pptx") {
      hasArtifact = true;
      const slides = artifact.deck.slides;
      shape.contentSlides = (shape.contentSlides ?? 0) + slides.length;
      shape.slides = (shape.slides ?? 0) + slides.length + 1;
      shape.bullets =
        (shape.bullets ?? 0) +
        slides.reduce((total, slide) => total + (slide.bullets?.length ?? 0), 0);
      shape.notes =
        (shape.notes ?? 0) +
        slides.filter((slide) => Boolean(slide.notes?.trim())).length;
    } else {
      hasArtifact = true;
      const sections = artifact.report.sections;
      const paragraphs = sections.reduce(
        (total, section) => total + section.paragraphs.length,
        0
      );
      const words = sections.reduce(
        (total, section) =>
          total +
          section.paragraphs.reduce(
            (sectionTotal, paragraph) => sectionTotal + countWords(paragraph),
            0
          ),
        0
      );
      const references = sections
        .filter((section) => /reference/i.test(section.heading))
        .reduce((total, section) => total + section.paragraphs.length, 0);

      shape.sections = (shape.sections ?? 0) + sections.length;
      shape.paragraphs = (shape.paragraphs ?? 0) + paragraphs;
      shape.words = (shape.words ?? 0) + words;
      shape.references = (shape.references ?? 0) + references;
    }
  }

  const links = countLinks(reply);
  if (links > 0) shape.links = links;
  const replyWords = countWords(reply);
  if (replyWords > 0) shape.replyWords = replyWords;
  if (!hasArtifact && links === 0 && replyWords === 0) return null;
  return shape;
}

export function deriveTaskSuccess(
  ok: boolean,
  replySource: ReplySource,
  artifacts: Artifact[]
): boolean {
  if (!ok) return false;
  return artifacts.length > 0 || replySource === "model";
}

/**
 * Evaluates requested scope against measured output shape. Returns null when
 * the scope contains no measurable criteria, false when a criterion is missing
 * or unmet, and true when every criterion passes.
 */
export function evaluateScope(
  shape: ExecutionOutputShape | null,
  scope: RequestedScope | null | undefined
): boolean | null {
  if (!scope) return null;
  const checks: boolean[] = [];

  const checkRange = (
    value: number | undefined,
    min: number | undefined,
    max: number | undefined
  ) => {
    if (min === undefined && max === undefined) return;
    if (value === undefined) {
      checks.push(false);
      return;
    }
    if (min !== undefined && value < min) {
      checks.push(false);
      return;
    }
    if (max !== undefined && value > max) {
      checks.push(false);
      return;
    }
    checks.push(true);
  };

  checkRange(
    shape?.words ?? shape?.replyWords,
    scope.minWords,
    scope.maxWords
  );
  checkRange(shape?.contentSlides, scope.minSlides, scope.maxSlides);
  checkRange(shape?.sections, scope.minSections, scope.maxSections);
  checkRange(shape?.references, scope.minReferences, undefined);
  checkRange(shape?.paragraphs, scope.minParagraphs, undefined);
  checkRange(shape?.links, scope.minLinks, undefined);

  if (scope.requiredSkills?.length) {
    const skills = new Set<Skill>(shape?.skills ?? []);
    checks.push(scope.requiredSkills.every((skill) => skills.has(skill)));
  }

  if (!checks.length) return null;
  return checks.every(Boolean);
}

export interface ClassifiedError {
  category: GeminiErrorCategory;
  httpStatus: number | null;
  code: string | null;
}

export function classifyError(error: unknown): ClassifiedError {
  const failure = getGeminiFailureFromError(error);
  if (failure) {
    return {
      category: failure.errorCategory,
      httpStatus: failure.httpStatus,
      code: failure.httpStatus?.toString() ?? failure.errorCategory,
    };
  }

  if (error instanceof Error) {
    if (error.name === "TimeoutError" || /timed?\s*out/i.test(error.message)) {
      return { category: "timeout", httpStatus: null, code: "timeout" };
    }
    if (error.name === "AbortError") {
      return { category: "aborted", httpStatus: null, code: "aborted" };
    }
    if (/invalid outline|invalid spec|invalid json|JSON/i.test(error.message)) {
      return {
        category: "invalid_output",
        httpStatus: null,
        code: "invalid_output",
      };
    }
    if (/safety|blocked/i.test(error.message)) {
      return {
        category: "safety_block",
        httpStatus: null,
        code: "safety_block",
      };
    }
    if (/database|D1|persist|storage/i.test(error.message)) {
      return { category: "internal", httpStatus: null, code: "internal" };
    }
  }

  return { category: "unknown", httpStatus: null, code: "unknown" };
}
