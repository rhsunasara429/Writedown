#!/usr/bin/env node
/**
 * Export measurement tables from D1 as JSON for offline analysis.
 * Uses the local Wrangler installation; no runtime dependencies are added.
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const WRANGLER = path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");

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

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function parseSince(value) {
  if (value === undefined) return null;
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) return Math.floor(numeric);
  const parsed = Date.parse(String(value));
  if (Number.isNaN(parsed)) {
    throw new Error("--since must be an ISO date or epoch milliseconds.");
  }
  return parsed;
}

function safeBatchId(value) {
  if (value === undefined) return null;
  const batchId = String(value);
  if (!/^[A-Za-z0-9._:-]{1,64}$/.test(batchId)) {
    throw new Error("--batch-id contains unsupported characters.");
  }
  return batchId;
}

function parseWranglerJson(stdout) {
  const text = stdout.trim();
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("[");
    const end = text.lastIndexOf("]");
    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error("Wrangler did not return parseable JSON.");
  }
}

function runWrangler(args) {
  if (!execFileSync) throw new Error("execFileSync is unavailable.");
  const output = execFileSync(
    process.execPath,
    [WRANGLER, ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  return parseWranglerJson(output);
}

function rowsFrom(output) {
  if (!Array.isArray(output)) return [];
  return output.flatMap((entry) =>
    entry && Array.isArray(entry.results) ? entry.results : []
  );
}

function query(sql, local, database) {
  const args = [
    "d1",
    "execute",
    database,
    local ? "--local" : "--remote",
    "--json",
    "--yes",
    "--command",
    sql,
  ];
  return rowsFrom(runWrangler(args));
}

function usage() {
  return [
    "Usage: node scripts/usage/export.mjs [options]",
    "",
    "Options:",
    "  --local | --remote        D1 target (default local)",
    "  --database <name>         Default agent-studio-db",
    "  --out <directory>         Default scripts/usage/exports/<timestamp>",
    "  --batch-id <id>           Export one controlled-test batch",
    "  --since <iso|epoch-ms>    Only executions created at or after this time",
    "  --limit <n>               Maximum executions to export (default 100000)",
    "  --dry-run                 Print SQL without running Wrangler",
    "",
    "The export contains metadata only: no prompts, replies, uploads, instructions, or keys.",
  ].join("\n");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }

  const local = !args.remote;
  const database = String(args.database ?? "agent-studio-db");
  if (!/^[A-Za-z0-9._-]+$/.test(database)) {
    throw new Error("--database contains unsupported characters.");
  }
  const batchId = safeBatchId(args["batch-id"]);
  const since = parseSince(args.since);
  const limit = Number(args.limit ?? 100000);
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000000) {
    throw new Error("--limit must be an integer between 1 and 1000000.");
  }
  const outDir = path.resolve(
    ROOT,
    args.out ?? path.join("scripts/usage/exports", timestamp())
  );

  const executionWhere = [];
  if (since !== null) executionWhere.push(`created_at >= ${since}`);
  if (batchId) executionWhere.push(`batch_id = '${batchId}'`);
  const executionFilter = executionWhere.length
    ? ` WHERE ${executionWhere.join(" AND ")}`
    : "";
  const joinFilter = executionWhere.length
    ? ` WHERE ${executionWhere.map((clause) => `e.${clause}`).join(" AND ")}`
    : "";

  const sql = {
    executions: `SELECT * FROM ai_executions${executionFilter} ORDER BY created_at ASC LIMIT ${limit};`,
    calls: `SELECT c.* FROM ai_calls c JOIN ai_executions e ON e.id = c.execution_id${joinFilter} ORDER BY c.created_at ASC, c.call_index ASC;`,
    attempts: `SELECT a.* FROM ai_attempts a JOIN ai_executions e ON e.id = a.execution_id${joinFilter} ORDER BY a.created_at ASC, a.call_index ASC, a.attempt_index ASC;`,
  };

  if (args["dry-run"]) {
    console.log(JSON.stringify({ local, database, batchId, since, outDir, sql }, null, 2));
    return;
  }

  console.log(`Exporting ${local ? "local" : "remote"} D1 database ${database}...`);
  const executions = query(sql.executions, local, database);
  const calls = query(sql.calls, local, database);
  const attempts = query(sql.attempts, local, database);

  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.join(outDir, "executions.json"),
    `${JSON.stringify(executions, null, 2)}\n`,
    "utf8"
  );
  await writeFile(
    path.join(outDir, "calls.json"),
    `${JSON.stringify(calls, null, 2)}\n`,
    "utf8"
  );
  await writeFile(
    path.join(outDir, "attempts.json"),
    `${JSON.stringify(attempts, null, 2)}\n`,
    "utf8"
  );
  await writeFile(
    path.join(outDir, "export-manifest.json"),
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        target: local ? "local" : "remote",
        database,
        batchId,
        since,
        limit,
        counts: {
          executions: executions.length,
          calls: calls.length,
          attempts: attempts.length,
        },
      },
      null,
      2
    )}\n`,
    "utf8"
  );

  console.log(
    `Exported ${executions.length} executions, ${calls.length} calls, ${attempts.length} attempts to ${outDir}`
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Export failed.");
  process.exitCode = 1;
});
