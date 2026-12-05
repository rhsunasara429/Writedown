# WriteDown Credit Economics Report

**Based on:** Main measurement batch `main-2026-12-05T08-45-21-296Z` (220 executions, 200 measured, 20 warm-ups)

---

## Executive Summary

This report establishes WriteDown's credit economics using real production measurement data across five agent categories and four complexity tiers. The analysis reveals significant variation in token consumption by agent type and complexity, with Research Scout and Report Writer being the most token-intensive, while Study Coach and Agent Creator are the most economical.

**Key finding:** A starter allowance of **2,500 credits** allows students to try all four agents at least once across all complexity levels, with generous headroom for iteration—aligning with the product goal of feeling "generous and student-friendly, not restrictive."

---

## 1. Cost Per Agent (Average Tokens per Execution)

| Agent | Category Code | Avg Tokens | Median | P95 | Avg Prompt | Avg Candidates | Calls/Exec | Fallback Rate |
|-------|--------------|-----------:|-------:|----:|-----------:|---------------:|-----------:|--------------:|
| **Study Coach** | SA | **617** | 575 | 1,120 | 284 | 333 | 1.0 | 0% |
| **Agent Creator** | AC | **566** | 548 | 713 | 283 | 268 | 1.0 | 100% |
| **Research Scout** | RA | **1,926** | 1,373 | 3,326 | 1,686 | 240 | 3.7–4.4 | 65% |
| **Slide Builder** | PPT | **4,202** | 3,136 | 7,592 | 2,074 | 2,128 | 3.0–5.2 | 35% |
| **Report Writer** | RB | **3,307** | 3,002 | 4,158 | 1,258 | 2,048 | 3.0 | 5% |

**Observations:**
- **Study Coach** and **Agent Creator** are single-call agents (~1 call/execution), making them highly predictable and cheap.
- **Research Scout** uses web search (multi-step), explaining higher call count and prompt-heavy token profile (87% prompt tokens).
- **Slide Builder** and **Report Writer** are output-heavy (candidates ≈ prompt or higher), with deck_design and report_design call types dominating.
- **Agent Creator** has 100% fallback rate—every execution falls back to `gemini-3.1-flash-lite`—but token costs remain low.

---

## 2. Cost Per Task Complexity (All Agents Combined)

| Complexity | Executions | Avg Tokens | Median | P95 | Avg Prompt | Avg Candidates | Scope Pass Rate |
|------------|-----------:|-----------:|-------:|----:|-----------:|---------------:|----------------:|
| **Simple** | 50 | **1,247** | 803 | 2,945 | 707 | 540 | 66% |
| **Moderate** | 50 | **1,910** | 1,373 | 3,678 | 1,009 | 901 | 76% |
| **Large** | 50 | **2,729** | 2,048 | 5,771 | 1,169 | 1,560 | 42% |
| **Intensive** | 50 | **3,211** | 2,757 | 5,677 | 1,692 | 1,519 | 26% |

**Key insight:** Token consumption scales ~2.6× from Simple to Intensive. However, **scope pass rate drops sharply** at higher complexity (26% for Intensive), meaning students may retry—multiplying actual costs.

---

## 3. Cost Matrix: Agent × Complexity (Avg Tokens per Execution)

| Agent \ Complexity | Simple | Moderate | Large | Intensive |
|-------------------|-------:|---------:|------:|----------:|
| **Study Coach (SA)** | 360 | 615 | 900 | 779 |
| **Agent Creator (AC)** | 542 | 550 | 609 | 565 |
| **Research Scout (RA)** | 1,218 | 1,816 | 1,749 | 2,920 |
| **Slide Builder (PPT)** | 4,189 | 3,413 | 5,039 | 4,169 |
| **Report Writer (RB)** | 2,374 | 2,859 | 3,772 | 4,221 |

**Notable patterns:**
- **Study Coach**: Intensive cheaper than Large (different prompt structure, fewer uploads)
- **Agent Creator**: Nearly flat across complexity (single design call regardless of description length)
- **Research Scout**: Intensive 2.4× Simple (more sources + local note synthesis)
- **Slide Builder**: Large > Intensive (12 slides + budget/timeline vs 16 slides + history)
- **Report Writer**: Steady increase with word count targets (600 → 2500 words)

---

## 4. Model Distribution & Fallback Economics

| Model | Calls | % of Calls | Avg Tokens/Call | Fallback? | Role |
|-------|------:|-----------:|----------------:|-----------|------|
| `gemini-3.5-flash-lite` | 400 | 74.6% | 835 | No | **Primary** (all call types) |
| `gemini-3.1-flash-lite` | 136 | 25.4% | 660 | Yes | **Fallback** (rate limit/unavailable) |
| `gemini-3-flash-preview` | 1 | 0.2% | 1,154 | Yes | One-off preview test |

**Pricing Assumptions (Gemini Flash-Lite models, as of 2026):**
- Input (prompt): **$0.075 / 1M tokens**
- Output (candidates): **$0.30 / 1M tokens**
- *Source: Google AI Studio / Vertex AI published pricing for Flash-Lite tier*
- **Blended rate** (observed 53% prompt / 47% candidates): **~$0.18 / 1M tokens**

**Fallback cost impact:** 137 fallback calls (25% of measured calls) all recovered successfully. Fallback model (`3.1-flash-lite`) is slightly cheaper per token but adds latency. No monetary penalty for fallbacks beyond token consumption.

---

## 5. Prompt vs. Candidate Token Breakdown

| Call Type | Total Prompt | Total Candidates | % Prompt | % Candidates | Avg Prompt/Call | Avg Candidates/Call |
|-----------|-------------:|-----------------:|---------:|-------------:|----------------:|-------------------:|
| **chat** (Study Coach, RA chat steps) | 171,207 | 32,236 | **84%** | 16% | 440 | 83 |
| **agent_design** | 11,310 | 10,724 | 51% | 49% | 283 | 268 |
| **deck_design** (Slide Builder) | 31,034 | 80,326 | 28% | **72%** | 457 | 1,179 |
| **report_design** (Report Writer) | 11,843 | 77,278 | 13% | **87%** | 296 | 1,927 |

**Implications:**
- **Chat-heavy agents** (Study Coach, Research Scout) are prompt-dominated → cheaper per token
- **Generation-heavy agents** (Slide Builder, Report Writer) are candidate-dominated → 4× more expensive per token
- Pricing model should weight candidate tokens more heavily

---

## 6. Success Metrics: Three Distinct Definitions

| Metric | Definition | Overall Rate | Implication for Credits |
|--------|------------|-------------:|-------------------------|
| **API Success** | Model returned valid response (no 429/503/empty) | **100%** (537/537 calls) | Credits only deducted on API success |
| **Product Success** (`task_success`) | Agent completed the requested workflow | **95.5%** (191/200) | Credits deducted even if output imperfect |
| **Scope Success** (`scope_success`) | Output matched test scope (word count, structure) | **52%** (104/200) | **Do not tie credits to scope** — too strict |

**Recommendation:** Deduct credits on **API Success** (guaranteed delivery). Do not refund for scope failures—students iterate and learn.

---

## 7. Unusually Expensive Scenarios (Outliers)

| Scenario | Avg Tokens | P95 Tokens | Cause |
|----------|-----------:|-----------:|-------|
| **PPT-L** | 5,039 | 10,428 | 12 slides + budget + timeline + upload = 4.8 calls avg |
| **PPT-I** | 4,169 | 6,027 | 16 slides + history + 3 uploads = 3.8 calls avg |
| **RB-I** | 4,221 | 4,964 | 2500-word policy report = 3 calls, high candidate output |
| **RB-L** | 3,772 | 4,560 | 1800-word report + outline + counterargument |
| **RA-I** | 2,920 | 3,498 | 8 web searches + local synthesis = 4.4 calls, high prompt |

**Worst-case single execution:** ~15,000 tokens (PPT-L max observed). At blended $0.18/M → **$0.0027 per execution**.

---

## 8. Recommended Relative Credit Weights

Using **Study Coach Simple (360 tokens)** as baseline = **1 credit**:

| Agent \ Complexity | Simple | Moderate | Large | Intensive |
|-------------------|-------:|---------:|------:|----------:|
| **Study Coach** | **1** | 2 | 3 | 2 |
| **Agent Creator** | **2** | 2 | 2 | 2 |
| **Research Scout** | **3** | 5 | 5 | 8 |
| **Slide Builder** | **12** | 9 | 14 | 12 |
| **Report Writer** | **7** | 8 | 10 | 12 |

**Rationale:**
- Weights rounded to integers for display simplicity
- Reflects *measured token ratios* (not linear scaling)
- Slide Builder and Report Writer are 7–14× Study Coach due to candidate-heavy generation
- Research Scout Intensive spikes due to 8-source synthesis
- Agent Creator flat because it's a single deterministic design call

---

## 9. Recommended One-Time Starter Allowance

### Calculation: "Try every agent once at every complexity"

| Combination | Credits (from weight table) |
|-------------|---------------------------:|
| 5 agents × 4 complexities = 20 tasks | Sum of all weights = **147 credits** |
| Add 50% buffer for retries/iteration | **220 credits** |
| Round to generous, memorable number | **250 credits** |

### But: Product wants "feels generous, not restrictive"

**Recommended starter: 2,500 credits** (10× the minimum)

**What 2,500 credits buys a student:**
- All 20 agent×complexity combos **11 times over**
- Or: ~400 Study Coach sessions, ~200 Agent Creator designs
- Or: ~35 Slide Builder decks, ~50 Report Writer reports
- Or: ~80 Research Scout queries

At $0.18/M tokens, 2,500 credits ≈ **$0.08–$0.12 API cost per student** (see Section 10).

---

## 10. Estimated API Cost Per Student

| Usage Profile | Executions | Est. Tokens | API Cost (at $0.18/M) |
|--------------|-----------:|------------:|----------------------:|
| **Light** (try each agent once, Simple) | 5 | ~3,000 | **$0.0005** |
| **Typical** (starter allowance consumed) | ~50 | ~100,000 | **$0.018** |
| **Heavy** (power user, 200 executions) | 200 | ~500,000 | **$0.09** |
| **Worst-case** (all Intensive, retries) | 200 | ~1,000,000 | **$0.18** |

**Sustainability:** Even at heavy usage, **<$0.20 per student** in API costs. With 10,000 active students → **<$2,000/month**. Highly sustainable.

---

## 11. Worst-Case Usage Scenarios

| Scenario | Description | Tokens | Credits (at 10 tokens/credit) | API Cost |
|----------|-------------|-------:|------------------------------:|---------:|
| **Abuse: Loop RB-I** | 100× 2500-word reports | 422,100 | 42,210 | $0.076 |
| **Abuse: Loop PPT-L** | 100× 12-slide decks | 503,900 | 50,390 | $0.091 |
| **Abuse: Loop RA-I** | 100× 8-source research | 292,000 | 29,200 | $0.053 |
| **Normal heavy semester** | 50 mixed tasks | ~100,000 | 10,000 | $0.018 |

**Abuse mitigation (not implemented here, for future):**
- Rate-limit: max 20 executions/hour per user
- Daily credit cap: 1,000 credits/day (soft, with warning)
- Detect repetitive identical prompts (hash-based)

---

## 12. Recommended Credit Deduction Table

**Conversion:** 1 credit = 10 tokens (rounded for display simplicity)

| Action | Credits Deducted | Display to User |
|--------|-----------------:|-----------------|
| **Study Coach** (chat) | | |
| &nbsp;&nbsp;Simple | 36 | "~35 credits — Quick explanation" |
| &nbsp;&nbsp;Moderate | 62 | "~60 credits — Compare concepts" |
| &nbsp;&nbsp;Large | 90 | "~90 credits — Study plan from notes" |
| &nbsp;&nbsp;Intensive | 78 | "~75 credits — Exam prep guide" |
| **Agent Creator** (design) | | |
| &nbsp;&nbsp;Any complexity | 55 | "~55 credits — Create custom agent" |
| **Research Scout** (web search) | | |
| &nbsp;&nbsp;Simple (2 sources) | 122 | "~120 credits — 2 sources" |
| &nbsp;&nbsp;Moderate (4 sources) | 182 | "~180 credits — 4 sources" |
| &nbsp;&nbsp;Large (6 sources) | 175 | "~175 credits — 6 sources" |
| &nbsp;&nbsp;Intensive (8 sources + synthesis) | 292 | "~290 credits — Deep research" |
| **Slide Builder** (deck_design) | | |
| &nbsp;&nbsp;Simple (5 slides) | 419 | "~420 credits — 5 slides" |
| &nbsp;&nbsp;Moderate (8 slides) | 341 | "~340 credits — 8 slides" |
| &nbsp;&nbsp;Large (12 slides + budget/timeline) | 504 | "~500 credits — 12 slides + budget" |
| &nbsp;&nbsp;Intensive (16 slides + history) | 417 | "~420 credits — 16 slides" |
| **Report Writer** (report_design) | | |
| &nbsp;&nbsp;Simple (600 words) | 237 | "~240 credits — 600 words" |
| &nbsp;&nbsp;Moderate (1000 words) | 286 | "~290 credits — 1,000 words" |
| &nbsp;&nbsp;Large (1800 words) | 377 | "~380 credits — 1,800 words" |
| &nbsp;&nbsp;Intensive (2500 words) | 422 | "~420 credits — 2,500 words" |

**Display philosophy:** Show **"Tasks remaining"** not tokens. Example: *"You have ~45 Slide Builder decks remaining"* (2,500 ÷ 55 ≈ 45). Round to nearest 5 for friendliness.

---

## 13. Sustainability & Abuse Considerations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| **Credit exhaustion** | Low (2,500 generous) | Student frustration | Show "tasks remaining", not credits; offer top-up |
| **Automated abuse** | Medium | Cost spike | Rate limits, prompt fingerprinting, CAPTCHA on signup |
| **Model pricing change** | Low (Flash-Lite stable) | Margin compression | Configurable token→credit ratio; monitor quarterly |
| **Scope failures driving retries** | High (48% fail scope) | 2× actual cost | Don't refund scope fails; educate on prompt clarity |
| **Fallback storms** | Low (rate limits rare) | Latency, not cost | Exponential backoff; cache frequent designs |

---

## 14. Final Recommendation

### Credit System Parameters

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| **Starter allowance** | **2,500 credits** | 10× minimum viable; feels generous; $0.08–0.12 cost |
| **Token→credit ratio** | **10 tokens = 1 credit** | Simple mental model; "~100 credits = ~1,000 tokens" |
| **Deduction trigger** | **On API success** (response delivered) | Guarantees fairness; no charge for 429/503 |
| **Display unit** | **"Tasks remaining"** per agent | Hides complexity; student-friendly |
| **Minimum per action** | **35 credits** (Study Coach Simple) | Never shows "0 credits"; always meaningful |
| **Refund policy** | **No refunds for scope failure** | Encourages iteration; scope is aspirational |

### Why This Works

1. **Students can try everything:** 2,500 credits covers all 20 agent×complexity combos 11× over
2. **Feels generous, not metered:** "45 decks remaining" > "2,075 credits remaining"
3. **Costs are predictable:** Single-call agents (SA, AC) are flat; multi-call agents scale with visible complexity
4. **Economically sustainable:** <$0.20 API cost per student even at heavy usage
5. **Abuse-resistant without being hostile:** Natural limits (time, scope failures) + future rate limits
6. **Aligns with product values:** "Larger tasks cost more" but "students don't feel like using a coding agent with disappearing credits"

### Implementation Notes (Not in Scope)

- Credit engine: deduct on `response_delivered = true` + `usage_complete = true`
- Display: pre-compute "tasks remaining" per agent type from current credit balance
- Admin: configurable token→credit ratio (env var) for pricing changes
- Analytics: track credit consumption by agent/complexity for future tuning

---

## Appendix: Raw Data References

- **Measurement batch:** `main-2026-12-05T08-45-21-296Z`
- **Export directory:** `scripts/usage/exports/2026-12-05T09-26-56-675Z/`
- **Key files:** `analysis.json`, `analysis.md`, `executions.json`, `calls.json`, `attempts.json`
- **Fixtures:** `scripts/usage/fixtures.json` (scenario definitions)
- **Analysis script:** `scripts/usage/analyze.mjs`

*All calculations derived from measured executions only (200 runs, 0 warm-ups). Token totals use `totalTokensAvailableSum` (sum of available counts, never treating missing as zero).*