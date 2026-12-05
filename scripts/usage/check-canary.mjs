#!/usr/bin/env node
/**
 * Privacy canary check. Proves synthetic prompt/instruction/upload content did
 * not enter measurement tables or controlled-test run logs.
 *
 * The default canary matches the synthetic fixture in scripts/usage/fixtures.json.
 */
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const WRANGLER = path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const DEFAULT_CANARY = "CANARY_USAGE_TEST_DO_NOT_STORE_7f3a";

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
    "Usage: node scripts/usage/check-canary.mjs [options]",
    "",
    "Options:",
    "  --local | --remote        D1 target (default local)",
    "  --database <name>         Default agent-studio-db",
    "  --canary <text>           Default CANARY_USAGE_TEST_DO_NOT_STORE_7f3a",
    "  --logs <paths>            Comma-separated log files/directories",
    "  --dry-run                 Print SQL without querying",
    "",
    "Exit code 0 means clean; 1 means the canary was found.",
  ].join("\n");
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

function rowsFrom(output) {
  if (!Array.isArray(output)) return [];
  return output.flatMap((entry) =>
    entry && Array.isArray(entry.results) ? entry.results : []
  );
}

function runWrangler(args) {
  const output = execFileSync(
    process.execPath,
    [WRANGLER, ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  return rowsFrom(parseWranglerJson(output));
}

function escapeSql(value) {
  return value.replace(/'/g, "''");
}

function canarySql(canary) {
  const value = escapeSql(canary);
  const textColumns = {
    ai_executions: [
      "id",
      "source",
      "environment",
      "batch_id",
      "scenario_id",
      "complexity",
      "execution_kind",
      "surface",
      "agent_skills",
      "reply_source",
      "error_category",
      "error_code",
      "models",
      "output_shape",
      "requested_scope",
      "app_version",
      "prompt_version",
    ],
    ai_calls: [
      "id",
      "execution_id",
      "call_type",
      "model",
      "model_version",
      "finish_reason",
      "block_reason",
      "error_category",
      "error_code",
    ],
    ai_attempts: ["id", "execution_id", "model", "error_category"],
  };
  return Object.entries(textColumns).map(([table, columns]) => {
    const predicate = columns
      .map((column) => `instr(coalesce(${column}, ''), '${value}') > 0`)
      .join(" OR ");
    return `SELECT '${table}' AS table_name, id FROM ${table} WHERE ${predicate};`;
  });
}

async function collectLogFiles(input) {
  const files = [];
  const visit = async (target) => {
    const info = await stat(target).catch(() => null);
    if (!info) return;
    if (info.isDirectory()) {
      const entries = await readdir(target, { withFileTypes: true });
      for (const entry of entries) {
        await visit(path.join(target, entry.name));
      }
      return;
    }
    if (!info.isFile() || info.size > 10 * 1024 * 1024) return;
    if (/\.(jsonl|log|txt|md)$/i.test(target)) files.push(target);
  };
  for (const target of input) {
    await visit(path.resolve(ROOT, target));
  }
  return files;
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
  const canary = String(args.canary ?? DEFAULT_CANARY).trim();
  if (!canary) throw new Error("--canary must not be empty.");
  const sql = canarySql(canary);

  if (args["dry-run"]) {
    console.log(JSON.stringify({ target: local ? "local" : "remote", database, canary, sql }, null, 2));
    return;
  }

  const found = [];
  for (const statement of sql) {
    const rows = runWrangler([
      "d1",
      "execute",
      database,
      local ? "--local" : "--remote",
      "--json",
      "--yes",
      "--command",
      statement,
    ]);
    for (const row of rows) {
      found.push(`${row.table_name}:${row.id}`);
    }
  }

  const logTargets = args.logs
    ? String(args.logs)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : ["scripts/usage/runs"];
  const logFiles = await collectLogFiles(logTargets);
  for (const file of logFiles) {
    const content = await readFile(file, "utf8").catch(() => "");
    if (content.includes(canary)) {
      found.push(path.relative(ROOT, file));
    }
  }

  if (found.length) {
    console.error(`Canary found in ${found.length} location(s):`);
    for (const location of found) console.error(`- ${location}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `Canary not found in measurement tables or ${logFiles.length} log file(s).`
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Canary check failed.");
  process.exitCode = 1;
});
