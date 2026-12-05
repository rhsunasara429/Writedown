#!/usr/bin/env node
/**
 * Sequential controlled-test harness for WriteDown usage measurement.
 *
 * The harness never sends prompts, uploads, instructions, replies, tokens, or
 * API keys to the run log. It only records scenario identity and the minimal
 * response fields returned by the internal test endpoint.
 */
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runOne, ENDPOINT } from "./request-runner.mjs";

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
    "Usage: node scripts/usage/run-tests.mjs [options]",
    "",
    "Options:",
    "  --mode pilot|main          pilot defaults to 3 repetitions, main to 10",
    "  --repetitions <n>          Override repetitions (main minimum recommended: 5)",
    "  --warmup <n>               Warm-up runs per scenario, labeled isWarmup (default 1)",
    "  --base-url <url>           Default http://localhost:3000",
    "  --token-env <name>         Environment variable holding the bearer token",
    "  --manifest <path>          Default scripts/usage/manifest.json",
    "  --fixtures <path>          Default scripts/usage/fixtures.json",
    "  --out <path>               JSONL run log path",
    "  --summary-out <path>       Summary JSON path",
    "  --scenario <ids>           Comma-separated scenario filter",
    "  --batch-id <id>            Default <mode>-<timestamp>",
    "  --delay-ms <n>             Delay between runs (default 1000)",
    "  --timeout-ms <n>           Per-request timeout (default 180000)",
    "  --dry-run                  Validate and print the plan without network calls",
    "  --no-stop-on-auth          Continue after a 401/404 instead of aborting",
    "",
    "The bearer token is read from the environment, never from the command line.",
  ].join("\n");
}

function parsePositiveInt(value, fallback, name) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer.`);
  }
  return parsed;
}

function validateScenario(scenario, fixtures) {
  if (!scenario || typeof scenario !== "object") {
    throw new Error("Every scenario must be an object.");
  }
  if (typeof scenario.id !== "string" || !scenario.id) {
    throw new Error("Every scenario needs a non-empty id.");
  }
  if (scenario.kind !== "student_task" && scenario.kind !== "agent_creation") {
    throw new Error(`Scenario ${scenario.id} has an unsupported kind.`);
  }
  if (
    !["simple", "moderate", "large", "intensive"].includes(scenario.complexity)
  ) {
    throw new Error(`Scenario ${scenario.id} has an unsupported complexity.`);
  }
  const fixture = fixtures[scenario.fixture ?? scenario.id];
  if (!fixture) {
    throw new Error(`Scenario ${scenario.id} is missing a synthetic fixture.`);
  }
  if (scenario.kind === "student_task") {
    if (!fixture.agent || typeof fixture.agent !== "object") {
      throw new Error(`Scenario ${scenario.id} needs a fixture agent.`);
    }
    if (typeof fixture.message !== "string" || !fixture.message) {
      throw new Error(`Scenario ${scenario.id} needs a fixture message.`);
    }
  } else if (
    typeof fixture.description !== "string" ||
    !fixture.description
  ) {
    throw new Error(`Scenario ${scenario.id} needs a fixture description.`);
  }
  return fixture;
}

function buildRequest(scenario, fixture, options) {
  const request = {
    kind: scenario.kind,
    scenarioId: scenario.id,
    complexity: scenario.complexity,
    batchId: options.batchId,
    isWarmup: options.isWarmup,
  };
  if (!options.isWarmup && options.repetition !== null) {
    request.repetition = options.repetition;
  }
  if (scenario.requestedScope) {
    request.requestedScope = scenario.requestedScope;
  }
  if (scenario.kind === "student_task") {
    request.agent = fixture.agent;
    request.message = fixture.message;
    request.history = fixture.history ?? [];
    request.uploads = fixture.uploads ?? [];
  } else {
    request.description = fixture.description;
  }
  return request;
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeOrigin(url) {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ""}`;
  } catch {
    return "invalid-url";
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }

  const mode = args.mode ?? "pilot";
  if (mode !== "pilot" && mode !== "main") {
    throw new Error("--mode must be pilot or main.");
  }
  const defaultRepetitions = mode === "pilot" ? 3 : 10;
  const repetitions = parsePositiveInt(
    args.repetitions,
    defaultRepetitions,
    "--repetitions"
  );
  const warmup = parsePositiveInt(args.warmup, 1, "--warmup");
  const delayMs = parsePositiveInt(args["delay-ms"], 1000, "--delay-ms");
  const timeoutMs = parsePositiveInt(
    args["timeout-ms"],
    180000,
    "--timeout-ms"
  );
  const baseUrl = String(args["base-url"] ?? "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
  if (!/^https?:\/\//i.test(baseUrl)) {
    throw new Error("--base-url must start with http:// or https://.");
  }

  const manifestPath = path.resolve(
    ROOT,
    args.manifest ?? "scripts/usage/manifest.json"
  );
  const fixturesPath = path.resolve(
    ROOT,
    args.fixtures ?? "scripts/usage/fixtures.json"
  );
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const fixtures = JSON.parse(await readFile(fixturesPath, "utf8"));
  if (!Array.isArray(manifest.scenarios) || !manifest.scenarios.length) {
    throw new Error("Manifest has no scenarios.");
  }

  const filter = args.scenario
    ? new Set(
        String(args.scenario)
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      )
    : null;
  const scenarios = manifest.scenarios.filter(
    (scenario) => !filter || filter.has(scenario.id)
  );
  if (!scenarios.length) {
    throw new Error("No scenarios matched --scenario.");
  }
  const seen = new Set();
  for (const scenario of scenarios) {
    if (seen.has(scenario.id)) {
      throw new Error(`Duplicate scenario id: ${scenario.id}`);
    }
    seen.add(scenario.id);
    validateScenario(scenario, fixtures);
  }

  const batchId = String(
    args["batch-id"] ?? `${mode}-${timestamp()}`
  );
  const outPath = path.resolve(
    ROOT,
    args.out ??
      path.join(
        "scripts/usage/runs",
        `${timestamp()}-${mode}.jsonl`
      )
  );
  const summaryPath = path.resolve(
    ROOT,
    args["summary-out"] ??
      (outPath.toLowerCase().endsWith(".jsonl")
        ? outPath.replace(/\.jsonl$/i, ".summary.json")
        : `${outPath}.summary.json`)
  );

  const planned = scenarios.length * (warmup + repetitions);
  const tokenEnv = String(args["token-env"] ?? "USAGE_TEST_TOKEN");
  const token = process.env[tokenEnv]?.trim() ?? "";

  if (args["dry-run"]) {
    console.log(
      JSON.stringify(
        {
          mode,
          batchId,
          scenarios: scenarios.map((scenario) => scenario.id),
          warmupPerScenario: warmup,
          repetitionsPerScenario: repetitions,
          plannedRuns: planned,
          outPath,
          endpoint: ENDPOINT,
          tokenConfigured: Boolean(token),
        },
        null,
        2
      )
    );
    return;
  }

  if (!token) {
    throw new Error(
      `Set ${tokenEnv} in the environment. Tokens are never accepted as command-line arguments.`
    );
  }

  await mkdir(path.dirname(outPath), { recursive: true });
  await mkdir(path.dirname(summaryPath), { recursive: true });

  const summary = {
    mode,
    batchId,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    baseUrl,
    endpoint: ENDPOINT,
    plannedRuns: planned,
    attemptedRuns: 0,
    httpErrors: 0,
    measuredFailures: 0,
    authAborted: false,
    scenarios: {},
    timeoutMs,
    effectiveTimeoutMs: timeoutMs,
  };

  console.log(
    `[config] timeoutMs=${timeoutMs} delayMs=${delayMs} baseUrl=${sanitizeOrigin(baseUrl)} endpoint=${ENDPOINT} mode=${mode} batchId=${batchId} scenarios=${scenarios.map((s) => s.id).join(",")}`
  );

  let runNumber = 0;
  let aborted = false;

  for (const scenario of scenarios) {
    const fixture = validateScenario(scenario, fixtures);
    summary.scenarios[scenario.id] = {
      warmup: 0,
      measured: 0,
      httpErrors: 0,
      ok: 0,
      taskSuccess: 0,
      scopeSuccess: 0,
      scopeFailures: 0,
    };

    const runs = [
      ...Array.from({ length: warmup }, (_, index) => ({
        isWarmup: true,
        repetition: null,
        label: `warmup ${index + 1}`,
      })),
      ...Array.from({ length: repetitions }, (_, index) => ({
        isWarmup: false,
        repetition: index + 1,
        label: `rep ${index + 1}`,
      })),
    ];

    for (const run of runs) {
      if (aborted) break;
      runNumber += 1;
      const request = buildRequest(scenario, fixture, {
        batchId,
        isWarmup: run.isWarmup,
        repetition: run.repetition,
      });
      const perfStart = performance.now();
      const startedAt = Date.now();
      const result = await runOne(baseUrl, token, request, timeoutMs);
      const perfEnd = performance.now();
      const finishedAt = Date.now();

      const record = {
        recordedAt: new Date().toISOString(),
        runNumber,
        batchId,
        scenarioId: scenario.id,
        complexity: scenario.complexity,
        kind: scenario.kind,
        isWarmup: run.isWarmup,
        repetition: run.repetition,
        httpStatus: result.httpStatus,
        errorName: result.errorName,
        errorClassification: result.errorClassification,
        runnerTimeout: result.runnerTimeout,
        timeoutFiredAt: result.timeoutFiredAt,
        timeoutMs,
        startedAt: new Date(startedAt).toISOString(),
        finishedAt: new Date(finishedAt).toISOString(),
        durationMs: Math.round(perfEnd - perfStart),
        fetchElapsedMs: result.fetchElapsedMs,
        response: result.response,
      };
      await appendFile(outPath, `${JSON.stringify(record)}\n`, "utf8");

      summary.attemptedRuns += 1;
      const scenarioSummary = summary.scenarios[scenario.id];
      if (run.isWarmup) scenarioSummary.warmup += 1;
      else scenarioSummary.measured += 1;

      const responseOk =
        result.httpStatus !== null &&
        result.httpStatus >= 200 &&
        result.httpStatus < 300;
      if (!responseOk) {
        summary.httpErrors += 1;
        scenarioSummary.httpErrors += 1;
        console.log(
          `[${runNumber}/${planned}] ${scenario.id} ${run.label} HTTP ${result.httpStatus ?? "error"} (${result.errorName ?? "no response"})`
        );
        if (
          (result.httpStatus === 401 || result.httpStatus === 404) &&
          !args["no-stop-on-auth"]
        ) {
          summary.authAborted = true;
          aborted = true;
          console.log(
            "Stopping: endpoint returned 401/404. Check USAGE_TEST_TOKEN and USAGE_TEST_ENV. Partial runs are preserved."
          );
        }
      } else {
        const body = result.response ?? {};
        if (body.ok) {
          scenarioSummary.ok += 1;
        } else {
          summary.measuredFailures += 1;
        }
        if (body.taskSuccess) scenarioSummary.taskSuccess += 1;
        if (body.scopeSuccess === true) scenarioSummary.scopeSuccess += 1;
        if (body.scopeSuccess === false) scenarioSummary.scopeFailures += 1;
        console.log(
          `[${runNumber}/${planned}] ${scenario.id} ${run.label} HTTP ${result.httpStatus} ok=${Boolean(body.ok)} task=${Boolean(body.taskSuccess)} scope=${String(body.scopeSuccess)}`
        );
      }

      if (!aborted && runNumber < planned) {
        await sleep(delayMs);
      }
    }
    if (aborted) break;
  }

  summary.finishedAt = new Date().toISOString();
  summary.outPath = outPath;
  await writeFile(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  console.log("");
  console.log(
    `Completed ${summary.attemptedRuns}/${planned} runs. HTTP errors: ${summary.httpErrors}. Measured task failures: ${summary.measuredFailures}.`
  );
  console.log(`Run log: ${outPath}`);
  console.log(`Summary: ${summaryPath}`);
  if (summary.authAborted) process.exitCode = 1;
  else if (summary.httpErrors > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Usage harness failed.");
  process.exitCode = 1;
});