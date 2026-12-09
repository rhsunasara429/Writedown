# Usage Measurement Runbook (Phase 1)

This runbook covers the server-side Gemini usage measurement system for Study
Assistant, PPT Builder, Report Builder, Research Assistant, and agent creation.
Phase 1 measures usage only. It does not add credits, allowances, payments, or
student-facing usage UI, and it does not change prompts or models.

## What is recorded

Three additive D1 tables:

| Table | Purpose |
| --- | --- |
| `ai_executions` | One row per agent execution. Stores outcome, duration, scenario labels, token totals, output-shape counts, and error category. |
| `ai_calls` | One row per logical Gemini call, including calls that produced invalid JSON/schema output. Failed logical calls have `success = 0`. |
| `ai_attempts` | One row per failed model attempt inside a logical call, with its own token metadata when Gemini reported it. |

Measurement tables contain metadata only. They never store prompts, replies,
upload contents, agent instructions, user IDs, emails, session data, API keys,
full provider URLs, or raw provider error bodies.

Token counts are `NULL` when Gemini did not report them. A missing count is never
stored or summed as zero. Execution token totals are `NULL` when any contributing
successful call lacks a count. Failed-call usage stays on that failed call and
its attempts; it is not added to the successful execution total.

## What is not recorded

- No prompt or reply text.
- No upload or instruction text.
- No user, owner, agent, or session identifiers.
- No API keys or full Gemini URLs.
- No raw provider error bodies.
- No usage metadata in client responses.

## Environment and key separation

Use a local or staging environment with a separate Gemini test key. Do not run
controlled tests against production student traffic.

Create a local `.dev.vars` from `.dev.vars.example`:

```text
GEMINI_API_KEY=<separate test key>
USAGE_TEST_TOKEN=<long random token>
USAGE_TEST_ENV=local
USAGE_MEASUREMENT_ENV=local
```

For staging, set `USAGE_TEST_ENV=staging` and
`USAGE_MEASUREMENT_ENV=preview` (or `test`). The internal endpoint returns `404`
when:

- `USAGE_TEST_TOKEN` is unset,
- `USAGE_TEST_ENV` is not `local` or `staging`,
- `USAGE_MEASUREMENT_ENV` resolves to `production`, or
- the bearer token is missing or wrong.

The test token is read from the environment by the harness. Never pass it on the
command line or write it to a run log.

## Migration

The schema change is additive in `drizzle/0002_eager_mentor.sql`. Local:

```bash
npm run db:migrate:local
```

Remote staging (only after review):

```bash
npm run db:migrate:remote
```

`wrangler.jsonc` points D1 migrations at the `drizzle` directory.

## Scenarios and fixtures

`scripts/usage/manifest.json` defines 20 controlled scenarios:

- 16 student scenarios: `SA-S` through `SA-I`, `PPT-S` through `PPT-I`,
  `RB-S` through `RB-I`, and `RA-S` through `RA-I`.
- 4 agent-creation scenarios: `AC-S` through `AC-I`.

`S`, `M`, `L`, and `I` mean simple, moderate, large, and intensive. All request
content is synthetic and lives in `scripts/usage/fixtures.json`. The SA-I fixture
contains the privacy canary `CANARY_USAGE_TEST_DO_NOT_STORE_7f3a` inside an
upload. The canary must never appear in measurement tables or run logs.

Scope evaluation is recorded separately from prompt behavior:

- `minWords` uses generated report words when a report artifact exists; otherwise
  it uses reply words.
- `minSlides` counts content slides, excluding the generated cover.
- `minSections`, `minReferences`, and `minParagraphs` use report structure.
- `minLinks` counts unique links in the reply.
- `requiredSkills` is used for agent-creation scenarios.

Student requirements are parsed before the chat loop and enforced by the runtime:

- **PPT:** the requested total slide count (including the cover) is parsed from the
  latest message, then requirements, then history, then the tool argument. The
  deck is trimmed or repaired to that exact count.
- **Report:** requested word count, section count, reference count, and required
  headings are parsed from the message and history. The report prompt is built
  from that contract instead of a fixed 6-8-section prompt, and one repair call
  fixes missing sections, words, or references.
- **Research:** requested source count and recency are parsed. Search uses Gemini
  Google Search grounding first, then web scrapers (DuckDuckGo HTML, then Bing
  News RSS) as fallbacks. Real returned URLs are collected, unverified URLs are
  stripped from the reply, and a deterministic Sources list is appended.
- **Study Assistant:** explicit bullet counts, word limits, required include
  items, and comprehensive-depth requests are parsed. One revision call fixes a
  reply that misses them.

If the model replies with text when the message requires a file or search, the
runtime retries once with a forced directive and then executes the required tool
deterministically. A file request therefore cannot silently end as an outline.

Other current limits that affect results:

- Chat history: last 12 messages.
- Uploads: last 3, each truncated to 6,000 characters in the prompt.
- Student message: 8,000 characters maximum.

## Pilot run

Start the app locally or in staging with the test key, then run:

```bash
# 1 warm-up per scenario, then 3 measured repetitions per scenario
node scripts/usage/run-tests.mjs --mode pilot --base-url http://localhost:3000
```

The harness is sequential by default, labels warm-ups with `isWarmup: true`, and
appends every result to a JSONL file immediately. It does not discard failed or
incomplete runs. HTTP errors are recorded; measured task failures are data, not
harness failures.

Useful options:

```bash
# One scenario only
node scripts/usage/run-tests.mjs --mode pilot --scenario SA-S

# Validate the plan without making network calls
node scripts/usage/run-tests.mjs --mode pilot --dry-run

# Larger delay if the test key is rate-limited
node scripts/usage/run-tests.mjs --mode pilot --delay-ms 2000
```

## Main run

Use 10 repetitions per scenario if quota allows; use at least 5 if quota is
limited. Warm-ups remain separate.

```bash
# 10 measured repetitions per scenario
node scripts/usage/run-tests.mjs --mode main --repetitions 10 --base-url http://localhost:3000

# Quota-limited main run
node scripts/usage/run-tests.mjs --mode main --repetitions 5 --base-url http://localhost:3000
```

Do not mix warm-up and measured runs when comparing configurations. Do not drop
failed runs from the export; they are part of the measurement.

## Export

Export local or remote D1 metadata as JSON:

```bash
# Newest local export directory
node scripts/usage/export.mjs --local

# One batch, remote staging
node scripts/usage/export.mjs --remote --batch-id main-2026-12-05T10-00-00-000Z

# Optional date filter and custom output
node scripts/usage/export.mjs --local --since 2026-12-01 --out scripts/usage/exports/december
```

The export writes `executions.json`, `calls.json`, `attempts.json`, and
`export-manifest.json`. It contains metadata only.

## Analyze

```bash
# Newest export
node scripts/usage/analyze.mjs

# Specific export
node scripts/usage/analyze.mjs --input scripts/usage/exports/december
```

The analysis writes `analysis.json` and `analysis.md`. It reports task success,
scope pass rate, token totals with coverage counts, durations, call/model
breakdowns, and failed-attempt categories. Warm-up runs are shown separately and
excluded from the measured summary.

## Privacy canary check

After a controlled run:

```bash
node scripts/usage/check-canary.mjs --local
```

The script searches all text columns in the three measurement tables and the
default run-log directory for the canary. It exits non-zero if found. Pass
`--logs` to check additional log files or directories.

## Retention and cleanup

Recommended raw retention: **90 days**. Cleanup is manual and never scheduled by
the application.

```bash
# Preview the SQL and cutoff
node scripts/usage/cleanup.mjs --local --days 90 --dry-run

# Execute the 90-day cleanup
node scripts/usage/cleanup.mjs --local --days 90 --yes

# Remove one specific batch regardless of age
node scripts/usage/cleanup.mjs --local --batch-id pilot-2026-12-05T09-00-00-000Z --yes
```

Deletion order is `ai_attempts`, `ai_calls`, then `ai_executions`. Export and
archive anything needed before cleanup.

## Failure behavior

- Usage recording is fail-open. A recorder or D1 failure is caught, logged as a
  compact event with only execution/scenario identity, and never changes an
  otherwise successful student response.
- If Gemini fails after earlier successful calls, earlier usage is preserved and
  the failed logical call is recorded separately.
- If a design call returns invalid JSON/schema output, the successful Gemini call
  is recorded with `output_valid = 0` and its usage is preserved. The tool error
  is counted; the failed design attempt is not swallowed.
- If all model fallbacks fail, each failed attempt is recorded in `ai_attempts`.
- Empty 200 responses that include `usageMetadata` keep that usage on the failed
  call.

## Security notes

- The Gemini API key is sent in the `x-goog-api-key` header, never in the URL.
- The internal endpoint is disabled by default and returns `404` when disabled or
  unauthorized.
- The internal endpoint accepts strict, size-limited JSON, does not persist test
  agents or messages, and returns only `executionId`, `ok`, `taskSuccess`,
  `scopeSuccess`, and output-shape counts.
- Client routes return only the existing product payloads; usage metadata is
  never exposed.
- Run logs contain scenario IDs and minimal endpoint responses, not prompts,
  uploads, instructions, replies, tokens, or API keys.

## Limitations

- Unit tests mock Gemini and prove recorder/runtime behavior; they do not prove
  live Gemini measurement.
- Live controlled runs require the separate test key, a local/staging endpoint,
  and available quota.
- Gemini may omit usage metadata. Those rows stay `NULL` and reduce coverage.
- Search results and grounding availability vary. The research path records
  provider failures and never invents URLs, so a live provider outage can still
  reduce link counts.
- Scope failures are product failures, not expected behavior. Large or intensive
  reports and decks may still consume an extra repair call, which increases
  token usage.
- Phase 1 does not calculate cost, credits, allowances, or per-user attribution.

## Acceptance checklist

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
npm run db:migrate:local
```

Also run `node scripts/usage/run-tests.mjs --mode pilot --dry-run` to validate the
manifest and fixtures before a live pilot.
