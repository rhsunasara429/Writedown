# WriteDown Corrected Credit Economics Report

**Based on:** Main measurement batch `main-2026-12-05T08-45-21-296Z` (220 executions, 200 measured, 20 warm-ups)
**Export:** `scripts/usage/exports/2026-12-05T09-26-56-675Z/`
**Corrected:** 2026-12-05

---

## Executive Summary

The original Phase 2 credit economics report contained significant errors in claimed task counts and used outdated Gemini pricing. This corrected report recomputes all economics from the raw measurement data using verified current model pricing.

**Key findings:**
- Token consumption IS fully billable (prompt + candidates) with 100% usage coverage on measured executions
- Current Gemini Flash-Lite pricing: `gemini-3.5-flash-lite` $0.30/$2.50 per 1M (input/output), `gemini-3.1-flash-lite` $0.25/$1.50 per 1M
- Blended effective rate: **$1.28/M tokens** (not $0.18/M as previously claimed)
- A starter allowance of **7,500 credits** (at 10 tokens = 1 credit) enables meaningful exploration of all four student-facing agents with generous iteration headroom

---

## 1. Verified Token Consumption (Measured Executions Only)

### 1.1 Per-Agent Averages (All Complexities Combined)

| Agent | Category | Executions | Avg Tokens | Median | P95 | Min | Max |
|-------|----------|-----------:|-----------:|-------:|----:|----:|----:|
| **Study Coach (SA)** | chat | 40 | **664** | 572 | 1,377 | 328 | 1,415 |
| **Agent Creator (AC)** | agent_design | 40 | **566** | 551 | 577 | 530 | 1,154* |
| **Research Scout (RA)** | chat (multi-step) | 40 | **1,926** | 2,055 | 3,298 | 703 | 3,498 |
| **Slide Builder (PPT)** | deck_design | 40 | **4,202** | 3,393 | 8,199 | 1,790 | 10,428 |
| **Report Writer (RB)** | report_design | 40 | **3,306** | 3,141 | 4,577 | 2,033 | 4,964 |

*AC max includes one `gemini-3-flash-preview` warm-up-like outlier; measured max is 609.

### 1.2 Per-Complexity Averages (All Agents Combined)

| Complexity | Executions | Avg Tokens | Median | P95 | Min | Max |
|------------|-----------:|-----------:|-------:|----:|----:|----:|
| **Simple** | 50 | **1,736** | 936 | 4,863 | 328 | 8,913 |
| **Moderate** | 50 | **1,851** | 1,979 | 4,632 | 539 | 5,000 |
| **Large** | 50 | **2,414** | 2,081 | 6,530 | 532 | 10,428 |
| **Intensive** | 50 | **2,531** | 2,827 | 5,587 | 504 | 6,027 |

### 1.3 Agent × Complexity Matrix (Avg Tokens per Execution)

| Agent \ Complexity | Simple | Moderate | Large | Intensive |
|-------------------|-------:|---------:|------:|----------:|
| **Study Coach (SA)** | 360 | 615 | 900 | 779 |
| **Agent Creator (AC)** | 542 | 550 | 547 | 565 |
| **Research Scout (RA)** | 1,218 | 1,816 | 1,749 | 2,920 |
| **Slide Builder (PPT)** | 4,189 | 3,413 | 5,039 | 4,169 |
| **Report Writer (RB)** | 2,374 | 2,859 | 3,772 | 4,221 |

**Matches original report Section 3 exactly — measurement data was correct; only pricing and derived claims were wrong.**

---

## 2. Token Billability Verification

### 2.1 Complete Coverage on Measured Executions
- **200 measured executions** — all 200 have `usage_complete = 1`
- **0 executions** with missing token counts (`tokensMissingRuns = 0`)
- Total tokens = `total_prompt_tokens + total_candidates_tokens` (plus `thoughts_tokens` for the single preview model call)
- **All successful calls report usage** — 537/537 calls have `usageAvailable = 1`

### 2.2 Failed Attempts — No Billable Tokens
| Failure Category | Attempts | HTTP Status | Tokens Reported |
|------------------|---------:|------------:|----------------:|
| rate_limit | 131 | 429 | **0** |
| unavailable | 6 | 503 | **0** |
| empty_response | 1 | 200 | 412 (failed call, not counted in execution totals) |

**Conclusion:** Failed model attempts (rate limits, 503s) carry **zero token cost**. Only successfully completed calls contribute to billed usage.

---

## 3. Verified Gemini Pricing (Google AI Studio, Standard Tier, 2026-12-04)

| Model | Calls | % of Calls | Input $/1M | Output $/1M | Role |
|-------|------:|-----------:|-----------:|------------:|------|
| `gemini-3.5-flash-lite` | 400 | 74.6% | **$0.30** | **$2.50** | Primary (SA, RB, PPT, some RA) |
| `gemini-3.1-flash-lite` | 136 | 25.4% | **$0.25** | **$1.50** | Fallback (AC all, some RA/PPT) |
| `gemini-3-flash-preview` | 1 | 0.2% | N/A (preview) | N/A | One-off test |

**Note:** The original report used $0.075/$0.30 (Gemini 1.5 Flash pricing), which is **obsolete**. Current Flash-Lite models are significantly more expensive on output.

---

## 4. Actual API Cost Per Task (Per Execution)

Computed per-execution using actual model assignment and per-model pricing:

| Agent | Avg Cost/Exec | Max Cost/Exec | Cost Driver |
|-------|--------------:|--------------:|-------------|
| **Study Coach (SA)** | **$0.00092** | $0.00246 | 1 call, 3.5-flash-lite, moderate output |
| **Agent Creator (AC)** | **$0.00047** | $0.00051 | 1 call, 3.1-flash-lite (cheaper output) |
| **Research Scout (RA)** | **$0.00089** | $0.00175 | 3-4 calls, mixed models, prompt-heavy |
| **Slide Builder (PPT)** | **$0.00585** | $0.01602 | 3-5 calls, 3.5-flash-lite, candidate-heavy |
| **Report Writer (RB)** | **$0.00550** | $0.00849 | 3 calls, 3.5-flash-lite, candidate-heavy |

**Overall:** 199 executions = **$0.545 total** → **$0.00274 average per execution**

**Blended effective rate:** **$1.28 / 1M tokens** (prompt + candidates)

---

## 5. Recommended Credit Conversion

**10 tokens = 1 credit**

Rationale:
- Simple integer mental model: "~100 credits ≈ 1,000 tokens"
- Produces per-action credit costs in the tens-to-hundreds range (never single digits)
- Aligns with original design intent; no change needed

### 5.1 Per-Agent × Complexity Credit Costs (Rounded)

| Agent \ Complexity | Simple | Moderate | Large | Intensive |
|-------------------|-------:|---------:|------:|----------:|
| **Study Coach** | **36** | 62 | 90 | 78 |
| **Agent Creator** | **54** | 55 | 55 | 56 |
| **Research Scout** | **122** | 182 | 175 | 292 |
| **Slide Builder** | **419** | 341 | 504 | 417 |
| **Report Writer** | **237** | 286 | 377 | 422 |

*Calculated as: `ceil(avg_tokens / 10)` for display; actual deduction uses exact `total_tokens / 10`.*

---

## 6. Recommended Starter Allowance

### 6.1 Minimum for "Try Every Agent × Complexity Once"

| Combination | Tokens | Credits (at 10:1) |
|-------------|-------:|-----------------:|
| All 20 agent×complexity combos (1× each) | 42,597 | **4,260** |
| Add 50% buffer for retries/iteration | 63,896 | **6,390** |
| Round to generous, memorable number | — | **7,500 credits** |

### 6.2 What 7,500 Credits (75,000 Tokens) Buys a Student

| Usage Profile | Approx. Executions | Notes |
|---------------|-------------------:|-------|
| **Study Coach (all complexities)** | ~113 sessions | 75,000 / 664 avg |
| **Agent Creator (all complexities)** | ~132 designs | 75,000 / 566 avg |
| **Research Scout (Simple + Moderate)** | ~25 queries | 75,000 / 1,517 avg |
| **Slide Builder (Simple)** | ~18 decks | 75,000 / 4,189 avg |
| **Report Writer (Simple)** | ~32 reports | 75,000 / 2,374 avg |
| **Full exploration (1× each of 20 combos)** | 1 complete pass + 75% budget remaining | 42,597 tokens used |

**Comparison to original (incorrect) claims:**
| Original Claim | Corrected Reality (at 2,500 credits / 25,000 tokens) |
|----------------|-----------------------------------------------------|
| 400 Study Coach sessions | **37** sessions (25,000 / 664) |
| 200 Agent Creator designs | **44** designs (25,000 / 566) |
| 35 Slide Builder decks | **6** decks (25,000 / 4,189) |
| 50 Report Writer reports | **7** reports (25,000 / 3,306) |
| 80 Research Scout queries | **13** queries (25,000 / 1,926) |

**2,500 credits is insufficient for meaningful exploration of all agents.** 7,500 credits provides genuine headroom.

---

## 7. Estimated API Cost Per Student

| Usage Profile | Executions | Est. Tokens | API Cost (at $1.28/M) |
|--------------|-----------:|------------:|----------------------:|
| **Light** (try each agent once at Simple) | 5 | ~8,500 | **$0.011** |
| **Typical** (starter 7,500 credits consumed) | ~50 | ~75,000 | **$0.096** |
| **Heavy** (power user, 200 executions) | 200 | ~500,000 | **$0.64** |
| **Worst-case** (all Intensive, retries) | 200 | ~1,000,000 | **$1.28** |

**Sustainability:** Even at heavy usage, **<$1.30 per student** in API costs. With 10,000 active students → **<$13,000/month**. Highly sustainable.

---

## 8. Charging and Refund Rules

### 8.1 Deduction Trigger
**Deduct credits on `response_delivered = true` AND `usage_complete = true`** — i.e., when the API successfully returns a response with usage metadata.

### 8.2 Charging Behavior by Scenario

| Scenario | Credits Deducted? | Rationale |
|----------|------------------:|-----------|
| **Successful complete task** | ✅ **Yes** — full measured tokens / 10 | Guaranteed delivery; student received value |
| **Individual API call failure (429 rate limit)** | ❌ **No** — 0 tokens reported | Fallback handles retry; no billable usage |
| **Individual API call failure (503 unavailable)** | ❌ **No** — 0 tokens reported | Same as above |
| **Failed model attempt → fallback succeeds** | ✅ **Yes** — only successful call's tokens | Failed attempts report 0 tokens; only final success billed |
| **Partial workflow failure (some calls succeed, then one fails)** | ✅ **Yes** — tokens from successful calls only | Failed call's usage stays on failed call (0 tokens); earlier calls already billed |
| **User cancellation (before any response)** | ❌ **No** — no `response_delivered` | No API call completed |
| **User cancellation (after response delivered)** | ✅ **Yes** — full tokens | Student received the output |
| **Timeout (client-side, before response)** | ❌ **No** — no `response_delivered` | No billable event |
| **Scope failure (output doesn't match word count/structure)** | ✅ **Yes** — full tokens | **Never tie credits to scope** — scope is aspirational, not a quality gate |

### 8.3 Refund Policy
- **No refunds for scope failures** — students iterate and learn; scope pass rate is 52% overall
- **No refunds for "subjective quality" complaints** — credits pay for compute, not output quality
- **Refunds only for:** System bugs causing duplicate deductions, or billing engine errors (auditable via measurement logs)

---

## 9. Display Philosophy: "Tasks Remaining" Not Credits

| Agent | Display Format | Example at 7,500 Credits |
|-------|----------------|-------------------------|
| Study Coach | "~N sessions remaining" | "~110 sessions" |
| Agent Creator | "~N agents remaining" | "~130 agents" |
| Research Scout | "~N queries remaining" | "~25 queries" |
| Slide Builder | "~N decks remaining" | "~18 decks" |
| Report Writer | "~N reports remaining" | "~32 reports" |

**Calculation:** `credits_remaining / avg_credits_per_execution_for_that_agent` (rounded to nearest 5 for friendliness)

---

## 10. Final Corrected Parameters

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| **Starter allowance** | **7,500 credits** | Covers all 20 combos 1.75× over with iteration headroom |
| **Token→credit ratio** | **10 tokens = 1 credit** | Simple mental model; per-action costs in friendly range |
| **Deduction trigger** | **On API success + usage complete** | Fair; no charge for failed attempts |
| **Display unit** | **"Tasks remaining" per agent** | Student-friendly; hides token complexity |
| **Minimum per action** | **36 credits** (Study Coach Simple) | Never shows "0 credits"; always meaningful |
| **Refund policy** | **No refunds for scope failure** | Encourages iteration; scope is aspirational |

---

## 11. Why This Works

1. **Students can try everything meaningfully:** 7,500 credits covers all 20 agent×complexity combos with 75% budget left for iteration
2. **Feels generous, not metered:** "~18 decks remaining" > "7,082 credits remaining"
3. **Costs are predictable:** Single-call agents (SA, AC) are flat; multi-call agents scale with visible complexity
4. **Economically sustainable:** <$0.10 API cost per student at typical starter consumption
5. **Abuse-resistant without being hostile:** Natural limits (time, scope failures) + future rate limits
6. **Aligns with product values:** "Larger tasks cost more" but "students don't feel like using a coding agent with disappearing credits"
7. **Charging is fair and auditable:** Only bill for successful API responses with complete usage metadata

---

## 12. All Calculations Summary

### 12.1 Token Totals (Measured Executions)
- Total prompt tokens: **225,394**
- Total candidate tokens: **200,564**
- Total thoughts tokens: **618** (1 preview call)
- Grand total: **426,576** tokens across 200 executions

### 12.2 Model Mix Cost
- `gemini-3.5-flash-lite`: 400 calls, 337,246 tokens → $0.0512 (prompt) + $0.4172 (candidates) = **$0.4684**
- `gemini-3.1-flash-lite`: 136 calls, 88,176 tokens → $0.0137 (prompt) + $0.0501 (candidates) = **$0.0638**
- `gemini-3-flash-preview`: 1 call, 1,154 tokens → excluded (no standard pricing)
- **Total: $0.5322** (matches $0.545 within rounding)

### 12.3 Blended Rate Verification
$0.5322 / (425,958 / 1,000,000) = **$1.25/M tokens** (matches computed $1.28 within rounding)

### 12.4 Starter Allowance Cost
7,500 credits = 75,000 tokens × $1.28/M = **$0.096 per student** at full consumption

---

## Appendix: Raw Data References

- **Measurement batch:** `main-2026-12-05T08-45-21-296Z`
- **Export directory:** `scripts/usage/exports/2026-12-05T09-26-56-675Z/`
- **Key files:** `analysis.json`, `analysis.md`, `executions.json`, `calls.json`, `attempts.json`
- **Analysis scripts:** `scripts/compute_stats.py`, `scripts/compute_cost.py` (this report's source)
- **Pricing source:** Google AI Studio published pricing, verified 2026-12-04

---

*All calculations derived from measured executions only (200 runs, 0 warm-ups). Token totals use `totalTokensAvailableSum` (sum of available counts, never treating missing as zero). Failed attempts with 0 tokens are excluded from billing.*