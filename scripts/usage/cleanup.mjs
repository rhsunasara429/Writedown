#!/usr/bin/env node
/**
 * Manual batch cleanup for raw usage measurement data.
 *
 * Recommended retention: 90 days. This script never runs automatically.
 */
import { execFileSync } from "node:child_process";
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

function usage() {
  return [
    "Usage: node scripts/usage/cleanup.mjs [options] --yes",
    "",
    "Options:",
    "  --local | --remote        D1 target (default local)",
    "  --database <name>         Default agent-studio-db",
    "  --days <n>                Delete rows older than n days (default 90)",
    "  --batch-id <id>           Delete one batch regardless of age",
    "  --dry-run                 Print SQL without deleting",
    "  --yes                     Confirm deletion (required for a real run)",
    "",
    "Deletion order is attempts, calls, then executions. There are no foreign keys,",
    "so the order is for auditability rather than constraint enforcement.",
  ].join("\n");
}

function safeBatchId(value) {
  if (value === undefined) return null;
  const batchId = String(value);
  if (!/^[A-Za-z0-9._:-]{1,64}$/.test(batchId)) {
    throw new Error("--batch-id contains unsupported characters.");
  }
  return batchId;
}

function runWrangler(args) {
  const output = execFileSync(
    process.execPath,
    [WRANGLER, ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  return output.trim();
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
  const days = Number(args.days ?? 90);
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    throw new Error("--days must be an integer between 1 and 3650.");
  }
  const batchId = safeBatchId(args["batch-id"]);
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const executionFilter = batchId
    ? `batch_id = '${batchId}'`
    : `created_at < ${cutoff}`;
  const executionIds = `SELECT id FROM ai_executions WHERE ${executionFilter}`;

  const sql = [
    `DELETE FROM ai_attempts WHERE execution_id IN (${executionIds});`,
    `DELETE FROM ai_calls WHERE execution_id IN (${executionIds});`,
    `DELETE FROM ai_executions WHERE ${executionFilter};`,
  ].join(" ");

  if (args["dry-run"] || !args.yes) {
    console.log(
      JSON.stringify(
        {
          target: local ? "local" : "remote",
          database,
          batchId,
          days,
          cutoff: new Date(cutoff).toISOString(),
          sql,
          executed: false,
        },
        null,
        2
      )
    );
    if (!args["dry-run"]) {
      console.log("Add --yes to execute this cleanup.");
    }
    return;
  }

  console.log(
    `Deleting ${batchId ? `batch ${batchId}` : `rows older than ${new Date(cutoff).toISOString()}`} from ${local ? "local" : "remote"} D1...`
  );
  const output = runWrangler([
    "d1",
    "execute",
    database,
    local ? "--local" : "--remote",
    "--json",
    "--yes",
    "--command",
    sql,
  ]);
  console.log(output);
  console.log("Cleanup complete.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Cleanup failed.");
  process.exitCode = 1;
});
