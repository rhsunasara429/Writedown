#!/usr/bin/env node
/**
 * Analyze an exported usage measurement batch. No network access and no
 * dependencies. Missing token counts stay missing; they are never summed as 0.
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      index += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function usage() {
  return [
    "Usage: node scripts/usage/analyze.mjs [options]",
    "",
    "Options:",
    "  --input <directory>    Export directory (default: newest under scripts/usage/exports)",
    "  --out <directory>      Output directory (default: input directory)",
    "  --scenario <ids>       Comma-separated scenario filter",
    "",
    "Reads executions.json, calls.json and attempts.json produced by export.mjs.",
  ].join("\n");
}

async function newestExportDir() {
  const root = path.join(ROOT, "scripts/usage/exports");
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  const dirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();
  if (!dirs.length) {
    throw new Error(
      "No export directory found. Run node scripts/usage/export.mjs first or pass --input."
    );
  }
  return path.join(root, dirs[0]);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function numberOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sumNullable(values) {
  if (!values.length) return null;
  let total = 0;
  for (const value of values) {
    const numeric = numberOrNull(value);
    if (numeric === null) return null;
    total += numeric;
  }
  return total;
}

function sumAvailable(values) {
  return values.reduce(
    (total, value) => total + (numberOrNull(value) ?? 0),
    0
  );
}

function percentile(values, fraction) {
  const available = values
    .filter((value) => typeof value === "number" && Number.isFinite(value))
    .sort((a, b) => a - b);
  if (!available.length) return null;
  const index = Math.min(
    available.length - 1,
    Math.max(0, Math.ceil(available.length * fraction) - 1)
  );
  return available[index];
}

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function bool(value) {
  return value === true || value === 1;
}

function bit(value) {
  return bool(value) ? 1 : 0;
}

function rate(count, total) {
  return total > 0 ? round(count / total, 4) : null;
}

function groupBy(items, keyFn) {
  const groups = new Map();
  for (const item of items) {
    const key = keyFn(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

function executionStats(executions) {
  const durations = executions.map((row) => numberOrNull(row.duration_ms));
  const tokenValues = executions.map((row) => numberOrNull(row.total_tokens));
  const tokensMissing = tokenValues.filter((value) => value === null).length;
  const scopeEvaluated = executions.filter(
    (row) => row.scope_success !== null && row.scope_success !== undefined
  ).length;
  const scopeSuccess = executions.filter((row) => bit(row.scope_success)).length;
  return {
    runs: executions.length,
    ok: executions.filter((row) => bit(row.task_success)).length,
    taskSuccess: executions.filter((row) => bit(row.task_success)).length,
    scopeEvaluated,
    scopeSuccess,
    scopeFailures: scopeEvaluated - scopeSuccess,
    scopePassRate: rate(scopeSuccess, scopeEvaluated),
    responseDelivered: executions.filter((row) => bit(row.response_delivered)).length,
    persistenceSuccess: executions.filter((row) => bit(row.persistence_success)).length,
    usageComplete: executions.filter((row) => bit(row.usage_complete)).length,
    callsWithUsage: executions.reduce(
      (total, row) => total + (numberOrNull(row.calls_with_usage) ?? 0),
      0
    ),
    callsWithoutUsage: executions.reduce(
      (total, row) => total + (numberOrNull(row.calls_without_usage) ?? 0),
      0
    ),
    successfulCalls: executions.reduce(
      (total, row) => total + (numberOrNull(row.successful_calls) ?? 0),
      0
    ),
    failedCalls: executions.reduce(
      (total, row) => total + (numberOrNull(row.failed_calls) ?? 0),
      0
    ),
    failedAttempts: executions.reduce(
      (total, row) => total + (numberOrNull(row.failed_attempts) ?? 0),
      0
    ),
    fallbackRuns: executions.filter((row) => bit(row.fallback_used)).length,
    totalPromptTokens: sumNullable(
      executions.map((row) => numberOrNull(row.total_prompt_tokens))
    ),
    totalCandidatesTokens: sumNullable(
      executions.map((row) => numberOrNull(row.total_candidates_tokens))
    ),
    totalTokens: sumNullable(tokenValues),
    totalTokensAvailableSum: sumAvailable(tokenValues),
    tokensAvailableRuns: tokenValues.length - tokensMissing,
    tokensMissingRuns: tokensMissing,
    p50DurationMs: percentile(durations, 0.5),
    p90DurationMs: percentile(durations, 0.9),
    p95DurationMs: percentile(durations, 0.95),
    maxDurationMs: durations.filter((value) => value !== null).length
      ? Math.max(...durations.filter((value) => value !== null))
      : null,
  };
}

function callStats(calls) {
  const tokenValues = calls.map((row) => numberOrNull(row.total_tokens));
  const missing = tokenValues.filter((value) => value === null).length;
  return {
    calls: calls.length,
    successful: calls.filter((row) => bit(row.success)).length,
    failed: calls.filter((row) => !bit(row.success)).length,
    outputValid: calls.filter((row) => bit(row.output_valid)).length,
    outputInvalid: calls.filter(
      (row) => row.output_valid !== null && row.output_valid !== undefined && !bit(row.output_valid)
    ).length,
    usageAvailable: calls.filter((row) => bit(row.usage_available)).length,
    usageMissing: missing,
    totalPromptTokens: sumNullable(
      calls.map((row) => numberOrNull(row.prompt_tokens))
    ),
    totalCandidatesTokens: sumNullable(
      calls.map((row) => numberOrNull(row.candidates_tokens))
    ),
    totalTokens: sumNullable(tokenValues),
    totalTokensAvailableSum: sumAvailable(tokenValues),
    cachedTokens: sumNullable(calls.map((row) => numberOrNull(row.cached_tokens))),
    thoughtsTokens: sumNullable(
      calls.map((row) => numberOrNull(row.thoughts_tokens))
    ),
    p50DurationMs: percentile(
      calls.map((row) => numberOrNull(row.duration_ms)),
      0.5
    ),
    p95DurationMs: percentile(
      calls.map((row) => numberOrNull(row.duration_ms)),
      0.95
    ),
    fallbackCalls: calls.filter((row) => bit(row.fallback_used)).length,
  };
}

function attemptStats(attempts) {
  return {
    attempts: attempts.length,
    usageAvailable: attempts.filter((row) => bit(row.usage_available)).length,
    usageMissing: attempts.filter((row) => !bit(row.usage_available)).length,
    totalTokens: sumNullable(
      attempts.map((row) => numberOrNull(row.total_tokens))
    ),
    totalTokensAvailableSum: sumAvailable(
      attempts.map((row) => numberOrNull(row.total_tokens))
    ),
  };
}

function displayTokens(stats) {
  if (stats.totalTokens !== null) return String(stats.totalTokens);
  return `n/a (${stats.tokensAvailableRuns}/${stats.runs} runs reported)`;
}

function displayCallTokens(stats) {
  if (stats.totalTokens !== null) return String(stats.totalTokens);
  return `n/a (${stats.calls - stats.usageMissing}/${stats.calls} calls reported)`;
}

function table(headers, rows) {
  const lines = [];
  lines.push(`| ${headers.join(" | ")} |`);
  lines.push(`| ${headers.map(() => "---").join(" | ")} |`);
  for (const row of rows) {
    lines.push(`| ${row.map((value) => String(value)).join(" | ")} |`);
  }
  return lines.join("\n");
}

function buildMarkdown(analysis) {
  const lines = [];
  lines.push("# WriteDown usage measurement analysis");
  lines.push("");
  lines.push(`Generated: ${analysis.generatedAt}`);
  lines.push(`Input: ${analysis.input}`);
  lines.push("");
  lines.push("## Execution summary (measured runs only)");
  lines.push("");
  lines.push(
    table(
      [
        "Scenario",
        "Runs",
        "Task success",
        "Scope pass",
        "Usage complete",
        "Total tokens",
        "Calls ok/failed",
        "Fallback runs",
        "p50 ms",
        "p95 ms",
      ],
      analysis.scenarios.map((entry) => [
        entry.scenarioId,
        entry.stats.runs,
        `${entry.stats.taskSuccess}/${entry.stats.runs}`,
        entry.stats.scopeEvaluated
          ? `${entry.stats.scopeSuccess}/${entry.stats.scopeEvaluated}`
          : "n/a",
        `${entry.stats.usageComplete}/${entry.stats.runs}`,
        displayTokens(entry.stats),
        `${entry.stats.successfulCalls}/${entry.stats.failedCalls}`,
        entry.stats.fallbackRuns,
        entry.stats.p50DurationMs ?? "n/a",
        entry.stats.p95DurationMs ?? "n/a",
      ])
    )
  );
  lines.push("");
  lines.push("## Warm-up runs (excluded from measured summary)");
  lines.push("");
  if (!analysis.warmups.length) {
    lines.push("No warm-up runs in this export.");
  } else {
    lines.push(
      table(
        ["Scenario", "Runs", "Task success", "Scope pass", "Total tokens", "p50 ms"],
        analysis.warmups.map((entry) => [
          entry.scenarioId,
          entry.stats.runs,
          `${entry.stats.taskSuccess}/${entry.stats.runs}`,
          entry.stats.scopeEvaluated
            ? `${entry.stats.scopeSuccess}/${entry.stats.scopeEvaluated}`
            : "n/a",
          displayTokens(entry.stats),
          entry.stats.p50DurationMs ?? "n/a",
        ])
      )
    );
  }
  lines.push("");
  lines.push("## Calls by type");
  lines.push("");
  lines.push(
    table(
      [
        "Call type",
        "Calls",
        "Success",
        "Failed",
        "Invalid output",
        "Usage missing",
        "Total tokens",
        "p50 ms",
        "p95 ms",
      ],
      analysis.callTypes.map((entry) => [
        entry.callType,
        entry.stats.calls,
        entry.stats.successful,
        entry.stats.failed,
        entry.stats.outputInvalid,
        entry.stats.usageMissing,
        displayCallTokens(entry.stats),
        entry.stats.p50DurationMs ?? "n/a",
        entry.stats.p95DurationMs ?? "n/a",
      ])
    )
  );
  lines.push("");
  lines.push("## Models");
  lines.push("");
  lines.push(
    table(
      ["Model", "Calls", "Success", "Failed", "Total tokens", "p50 ms"],
      analysis.models.map((entry) => [
        entry.model,
        entry.stats.calls,
        entry.stats.successful,
        entry.stats.failed,
        displayCallTokens(entry.stats),
        entry.stats.p50DurationMs ?? "n/a",
      ])
    )
  );
  lines.push("");
  lines.push("## Failed attempts by category");
  lines.push("");
  if (!analysis.attemptCategories.length) {
    lines.push("No failed attempts in this export.");
  } else {
    lines.push(
      table(
        ["Category", "Attempts", "HTTP statuses", "Tokens reported"],
        analysis.attemptCategories.map((entry) => [
          entry.category,
          entry.attempts,
          entry.httpStatuses.join(", ") || "n/a",
          entry.usageAvailable,
        ])
      )
    );
  }
  lines.push("");
  lines.push("## Error categories");
  lines.push("");
  if (!analysis.errorCategories.length) {
    lines.push("No execution errors in this export.");
  } else {
    lines.push(
      table(
        ["Category", "Executions", "Codes"],
        analysis.errorCategories.map((entry) => [
          entry.category,
          entry.executions,
          entry.codes.join(", ") || "n/a",
        ])
      )
    );
  }
  lines.push("");
  lines.push("## Notes");
  lines.push("");
  for (const note of analysis.notes) {
    lines.push(`- ${note}`);
  }
  return `${lines.join("\n")}\n`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }

  const input = path.resolve(
    ROOT,
    args.input ?? (await newestExportDir())
  );
  const outDir = path.resolve(ROOT, args.out ?? input);
  const executionsRaw = JSON.parse(
    await readFile(path.join(input, "executions.json"), "utf8")
  );
  const callsRaw = JSON.parse(
    await readFile(path.join(input, "calls.json"), "utf8")
  );
  const attemptsRaw = JSON.parse(
    await readFile(path.join(input, "attempts.json"), "utf8")
  );
  const executions = asArray(executionsRaw);
  const calls = asArray(callsRaw);
  const attempts = asArray(attemptsRaw);

  const filter = args.scenario
    ? new Set(
        String(args.scenario)
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      )
    : null;
  const filteredExecutions = filter
    ? executions.filter((row) => filter.has(row.scenario_id))
    : executions;
  const executionIds = new Set(filteredExecutions.map((row) => row.id));
  const filteredCalls = filter
    ? calls.filter((row) => executionIds.has(row.execution_id))
    : calls;
  const filteredAttempts = filter
    ? attempts.filter((row) => executionIds.has(row.execution_id))
    : attempts;

  const measured = filteredExecutions.filter((row) => !bit(row.is_warmup));
  const warmups = filteredExecutions.filter((row) => bit(row.is_warmup));
  const measuredIds = new Set(measured.map((row) => row.id));
  const measuredCalls = filteredCalls.filter((row) =>
    measuredIds.has(row.execution_id)
  );
  const measuredAttempts = filteredAttempts.filter((row) =>
    measuredIds.has(row.execution_id)
  );

  const scenarioGroups = groupBy(
    measured,
    (row) => row.scenario_id ?? "(none)"
  );
  const scenarios = [...scenarioGroups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([scenarioId, rows]) => ({
      scenarioId,
      complexity: rows[0]?.complexity ?? null,
      stats: executionStats(rows),
    }));

  const warmupGroups = groupBy(warmups, (row) => row.scenario_id ?? "(none)");
  const warmupEntries = [...warmupGroups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([scenarioId, rows]) => ({
      scenarioId,
      stats: executionStats(rows),
    }));

  const callTypeGroups = groupBy(
    measuredCalls,
    (row) => row.call_type ?? "(none)"
  );
  const callTypes = [...callTypeGroups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([callType, rows]) => ({
      callType,
      stats: callStats(rows),
    }));

  const modelGroups = groupBy(measuredCalls, (row) => row.model ?? "(none)");
  const models = [...modelGroups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([model, rows]) => ({
      model,
      stats: callStats(rows),
    }));

  const attemptGroups = groupBy(
    measuredAttempts,
    (row) => row.error_category ?? "unknown"
  );
  const attemptCategories = [...attemptGroups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, rows]) => ({
      category,
      attempts: rows.length,
      httpStatuses: [
        ...new Set(rows.map((row) => row.http_status).filter((value) => value !== null)),
      ].sort((a, b) => Number(a) - Number(b)),
      usageAvailable: rows.filter((row) => bit(row.usage_available)).length,
      stats: attemptStats(rows),
    }));

  const errorGroups = groupBy(
    measured.filter((row) => row.error_category),
    (row) => row.error_category
  );
  const errorCategories = [...errorGroups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, rows]) => ({
      category,
      executions: rows.length,
      codes: [...new Set(rows.map((row) => row.error_code).filter(Boolean))].sort(),
    }));

  const analysis = {
    generatedAt: new Date().toISOString(),
    input,
    batchId: filteredExecutions[0]?.batch_id ?? null,
    executionCount: filteredExecutions.length,
    measuredCount: measured.length,
    warmupCount: warmups.length,
    callsCount: filteredCalls.length,
    attemptsCount: filteredAttempts.length,
    measuredCallsCount: measuredCalls.length,
    measuredAttemptsCount: measuredAttempts.length,
    overall: executionStats(measured),
    overallCalls: callStats(measuredCalls),
    overallAttempts: attemptStats(measuredAttempts),
    scenarios,
    warmups: warmupEntries,
    callTypes,
    models,
    attemptCategories,
    errorCategories,
    notes: [
      "Token totals are null when any contributing successful call lacked a token count. Missing counts are never treated as zero.",
      "Warm-up runs are labeled separately and excluded from the measured scenario summary.",
      "Failed logical calls and failed model attempts are counted separately from successful calls.",
      "Scope success compares the requested test scope with measured output shape; it does not change product prompts or caps.",
      "This analysis reads metadata exports only. It does not prove live Gemini usage by itself.",
    ],
  };

  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.join(outDir, "analysis.json"),
    `${JSON.stringify(analysis, null, 2)}\n`,
    "utf8"
  );
  await writeFile(
    path.join(outDir, "analysis.md"),
    buildMarkdown(analysis),
    "utf8"
  );
  console.log(
    `Analyzed ${analysis.executionCount} executions (${analysis.measuredCount} measured, ${analysis.warmupCount} warm-up).`
  );
  console.log(`Wrote ${path.join(outDir, "analysis.json")}`);
  console.log(`Wrote ${path.join(outDir, "analysis.md")}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Analysis failed.");
  process.exitCode = 1;
});
