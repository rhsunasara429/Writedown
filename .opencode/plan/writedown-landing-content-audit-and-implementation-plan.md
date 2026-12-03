# Writedown Landing Page — Content & UX Audit + Implementation Plan

**Status:** Draft for approval  
**Date:** 2026-12-03  
**Scope:** Marketing landing page, shared marketing copy, and adjacent sign-up/metadata surfaces  
**Mode:** Plan only. No source files have been modified.

---

## 0. Executive summary

The redesigned landing page has a strong visual identity and a differentiated headline: **“Your academic work. Your AI agents.”** The underlying product is genuinely an agent builder: users choose a skill, write standing instructions, attach files, and reuse the agent.

The page, however, often sells a **document generator** instead. The three biggest credibility problems are:

1. **The hero demo contradicts itself.** It asks for a 10-slide deck from lecture notes, shows no uploaded file, promises an unrequested report draft, and displays a report about a different topic.
2. **Skills and Templates repeat the same four capabilities.** Templates adds sample prompts and filters, but its “Use this in the studio” links do not prefill or build anything.
3. **Pricing says both “one plan, no subscription” and “free while in beta.”** It also says “completely free for students,” which implies permanence and student verification that do not exist.

The plan below fixes those first, then tightens the remaining section copy so every claim matches the actual product.

### P0 changes

1. Replace the hero demo with one attached file, one agent, one task, one output, and a visible reuse cue.
2. Remove the standalone Templates section and merge its useful sample prompts into Skills.
3. Adopt **“Completely free during beta”** as the only pricing phrase, with a clear post-beta notice.
4. Remove or correct every unsupported output claim: exact 10 slides, APA style, one-page reports, cited summaries, “ready-to-submit,” and unqualified “private workspace.”
5. Align metadata and AuthScreen copy with agent-builder positioning.

### Expected outcome

- The first screen proves the product’s core loop: **input → agent → output → reuse.**
- The page becomes shorter and easier to scan, especially on mobile.
- Claims match what the current code actually produces.
- Skills become the single capability taxonomy; no duplicate Templates catalog.
- Beta messaging is consistent across hero, pricing, FAQ, footer, metadata, and sign-up.

---

## 1. Audit

### 1.1 Method and evidence

**Live page:** `https://writedown.rhsunasara429.workers.dev/`  
**Viewports tested:** 1440×900 desktop and 390×844 mobile  
**Live page height:** 8,789px desktop (9.8 screens); 11,953px mobile (14.2 screens)  
**Live metadata:** title and description use agent positioning, but the description ends with “Free for students.” The live HTML had no canonical link; the marketing layout only adds one when `NEXT_PUBLIC_SITE_URL` is configured.  
**Live AI status:** `/api/auth/me` returned `aiReady: true` for a guest device, so “AI included” and “no API key” are accurate in the current deployment.

**Code reviewed:**

- `src/app/(marketing)/page.tsx`
- `src/app/(marketing)/layout.tsx`
- `src/app/layout.tsx`
- `src/components/landing/Hero.tsx`
- `src/components/landing/Idea.tsx`
- `src/components/landing/SkillsShowcase.tsx`
- `src/components/landing/HowItWorks.tsx`
- `src/components/landing/WorkspacePreview.tsx`
- `src/components/landing/Templates.tsx`
- `src/components/landing/Pricing.tsx`
- `src/components/landing/FinalCTA.tsx`
- `src/components/landing/SiteHeader.tsx`
- `src/components/landing/SiteFooter.tsx`
- `src/lib/faq.ts`
- `src/lib/site.ts`
- `src/components/AuthScreen.tsx`
- `src/components/Dashboard.tsx`
- `src/lib/types.ts`
- `src/lib/design.ts`
- `src/lib/runtime.ts`
- `src/components/ArtifactCard.tsx`
- `src/components/GuestBanner.tsx`

**Limitations:** No production analytics or A/B data were used. The live deployed build may differ slightly from the local repository. The audit focuses on content truthfulness, positioning, and UX structure, not a visual redesign.

### 1.2 What is working

- **Visual identity:** the dark canvas, lime accent, typography, and section rhythm feel coherent and distinct.
- **Headline:** “Your academic work. Your AI agents.” is the strongest line on the page. It is specific enough to position the product and broad enough to cover four skills.
- **Real skill taxonomy:** the four user-facing skills match the runtime: PPT Builder, Report Builder, Study Assistant, Research Assistant.
- **Workspace concept:** the product’s real differentiator — saved agents with instructions and files — is at least represented in the Workspace section.
- **Honest technical FAQ:** no API key is required; PDF, DOCX, TXT, and Markdown uploads are supported; personal Gemini keys are optional.
- **Marketing metadata direction:** title, OG image, and JSON-LD already use agent-builder language, not generic “AI writing tool” language.

### 1.3 Findings

| ID | Severity | Finding | Evidence | Impact |
|---|---|---|---|---|
| A1 | Critical | Hero demo contradicts the request and the product | Prompt asks for a 10-slide DBMS deck from lecture notes, but no file is shown. Reply promises a report draft “for the same topic,” then displays `Enzyme kinetics.docx`, a different topic that was never requested. Output list hard-codes both artifacts. | The first product proof teaches visitors that the agent ignores instructions. This is the single biggest credibility leak. |
| A2 | High | Skills and Templates duplicate the same four capabilities | Skills cards: PPT Builder, Report Builder, Study Assistant, Research Assistant. Templates cards: Slide Smith, Report Writer, Research Assistant, Study Coach. Both link to `/studio`. Templates adds only sample prompts and category filters. | Adds roughly 1,250px on desktop and 920px on mobile without introducing a new product idea. Makes the page feel repetitive. |
| A3 | High | Templates promise a build action that does not happen | Description: “Every template is a starting point you can adapt in your own words — then personalize the agent it builds.” Every CTA is `href="/studio"` with no query parameter, prefill, or template selection. | Visitors expect a preconfigured agent; they get a blank studio. The copy overstates functionality. |
| A4 | High | Pricing contradicts itself | “Free for students,” “completely free for students,” “$0 one plan, no subscription,” then “Free while in beta.” FAQ says “we may introduce paid plans after beta.” | “One plan, no subscription” implies permanence; the beta note says the opposite. Visitors cannot tell whether the product is permanently free or temporarily free. |
| A5 | High | Output claims exceed actual generation behavior | Report generation produces 6–8 sections at 60–120 words each with plain-text references; no APA formatter and no one-page constraint. Deck prompt asks for 8–9 content slides plus a cover, so exact 10 slides is not guaranteed. Research uses top-5 DuckDuckGo results and source mentions, not formal citations. | Claims like “one-page lab report in APA style,” “10 slides,” and “cited summaries” set expectations the product cannot reliably meet. |
| A6 | High | “Private workspace” is unqualified | `/studio` is accessible without signup. Guest mode uses a device ID stored in the browser; guest work is not account-private. The live `/api/auth/me` returned a guest for a device ID. | The privacy claim is only true after sign-in. Guest users may assume account-level privacy they do not have. |
| A7 | Medium | CTA repetition dilutes the primary action | “Build Your First Agent” appears in Hero, How It Works, Pricing, and Final CTA, plus “Build an agent” in the header. Templates adds four “Use this in the studio” cards. | The page asks for the same action too many times and makes the scroll feel longer. |
| A8 | Medium | Mobile page is excessively long | 14.2 screens at 390×844. Skills is 1,847px; How It Works is 1,811px; Workspace is 1,698px. | Repetition is costly on mobile. Removing Templates and tightening How It Works would recover roughly 1.5–2 screens. |
| A9 | High | Positioning drifts outside the landing page | Root layout: “Notes in. Ready-to-submit work out.” AuthScreen: “AI study studio,” “Notes in. … better grades out,” “ready-to-submit work,” “Free to start.” | At sign-up, the product reverts to document-generator and grade-outcome language, undermining the agent-builder story and making risky academic claims. |
| A10 | Medium | Template inventory is inconsistent | Landing shows four templates: Slide Smith, Report Writer, Research Assistant, Study Coach. Dashboard shows three: Slide Smith, Report Writer, Quiz Coach. “Quiz Coach” promises practice quizzes, but the runtime has no quiz tool. Workspace says Study Coach “builds revision sets.” | Two different catalogs on adjacent surfaces; some promised study formats are not backed by runtime tools. |
| A11 | Medium | Brand and legal inconsistency | Copy alternates `Writedown`, `WriteDown`, and lowercase `writedown`. Footer legal links are “coming soon.” FAQ uses `WriteDown`; footer uses `Writedown`. | Inconsistent naming looks unpolished. “Coming soon” legal links weaken trust next to privacy claims. |
| A12 | Medium | Internal skill/export copy overstates capability | `SKILL_META.report.description` says “Word (.docx) & PDF/MD export,” but `ArtifactCard` only downloads PPTX and DOCX. `SKILLS` includes unused `flashcards`, `quiz`, and `study_guide` skills. | If surfaced in the studio, these claims create the same expectation gap as the landing page. |

### 1.4 Current page shape

**Section order:** Hero → Idea → Skills → How It Works → Workspace → Templates → Pricing → FAQ → Final CTA.

| Section | Desktop height | Mobile height |
|---|---:|---:|
| Hero | 1,206px | 1,290px |
| Idea | 624px | 1,268px |
| Skills | 828px | 1,847px |
| How It Works | 844px | 1,811px |
| Workspace | 1,312px | 1,698px |
| Templates | 1,250px | 920px |
| Pricing | 904px | 913px |
| FAQ | 691px | 731px |
| Final CTA | 564px | 536px |
| **Total** | **8,789px (9.8 screens)** | **11,953px (14.2 screens)** |

**Primary CTA map:**

- Header: “Build an agent” (desktop and mobile).
- Hero: “Build Your First Agent,” plus “Explore Skills.”
- Skills: each card links to `/studio` with “Build an agent with this skill.”
- How It Works: “Build Your First Agent.”
- Workspace: “Open your workspace.”
- Templates: four cards, each with “Use this in the studio.”
- Pricing: “Build Your First Agent.”
- Final CTA: “Build Your First Agent,” plus “Sign in.”

### 1.5 Positioning diagnosis

The product’s real wedge is:

> **A saved agent with a chosen skill, your standing instructions, your files, and a history of work you can reuse.**

The page currently shows:

- The **skill** taxonomy well.
- The **workspace** concept reasonably well, but only as a conceptual illustration.
- The **reuse** idea only in Workspace, after five sections.
- The **agent** idea weakly in the hero, because the demo looks like a single chat request with two files.

Visitors should leave the first screen understanding three things:

1. I can choose a skill.
2. I can shape the agent with my own instructions and files.
3. I can use the same agent again.

The current hero communicates only the first and third weakly, and the third is undermined by the unrelated second output.

---

## 2. Decisions required before implementation

| ID | Decision | Recommendation | Why it matters |
|---|---|---|---|
| D1 | Keep or remove standalone Templates? | **Remove** and merge sample prompts into Skills. | Removes duplication, fixes misleading CTAs, aligns with Dashboard, shortens the page. |
| D2 | Beta/pricing language | **“Completely free during beta”** everywhere, plus a post-beta notice. | Honest, consistent, avoids implying permanent free access. |
| D3 | Hero demo scope | **Single agent, single file, single task, single output, reuse strip.** | Proves the core loop without inventing a report the user did not request. |
| D4 | Claim standard | Every claim must be traceable to current code or be removed. | Prevents another round of “the demo promises what the product cannot do.” |
| D5 | Scope | **P0/P1 copy and structure first; functional fixes separately.** | Copy changes can ship quickly. Exact slide counts, APA formatting, citations, template prefill, and quiz tools are product changes. |
| D6 | Brand casing | Confirm one canonical form. Recommend **Writedown** in prose and lowercase `writedown` only in the wordmark; never `WriteDown`. | Removes visible inconsistency across FAQ, footer, metadata, and AuthScreen. |

**Approval gate:** Do not implement until D1–D6 are confirmed. In particular, D5 determines whether `src/lib/design.ts`, `src/lib/runtime.ts`, `src/components/ArtifactCard.tsx`, and `src/components/Dashboard.tsx` are in scope.

## 3. Content strategy

### 3.1 Skills vs Templates: merge into one section

**Recommendation: remove the standalone Templates section and merge its useful sample prompts into Skills.**

#### Why

- Skills and Templates describe the same four capabilities.
- The differentiator is reusable agents, not a template gallery.
- Templates’ only unique content is sample prompts and filters; sample prompts can live inside skill cards.
- Every “Use this in the studio” link goes to `/studio` with no prefill, so the section promises a build action it does not perform.
- Landing Templates (four) do not match Dashboard templates (three).
- Removing it cuts roughly 1,250px on desktop and 920px on mobile.
- It makes Skills the single taxonomy: four skills, four agent types, one place to start.

#### Merged section copy

**Eyebrow:** Skills  
**H2:** Four skills. Agents shaped around your work.  
**Description:** Every agent starts with a skill. Choose one, add your instructions, and give it a task. You can change skills later.

| Skill | Description | Sample task | CTA | Output badge |
|---|---|---|---|---|
| PPT Builder | Notes and briefs become a PPTX deck with speaker notes. | “Turn these lecture notes into a concise seminar deck.” | Build a presentation agent | PPTX |
| Report Builder | Your material becomes a structured DOCX report. | “Draft a structured lab report on enzyme kinetics.” | Build a report agent | DOCX |
| Study Assistant | Your notes become explanations and study guidance in chat. | “Explain the Krebs cycle like I’m revising for an exam.” | Build a study agent | Chat |
| Research Assistant | A question becomes a source-linked summary from the web. | “Find current sources on renewable energy storage.” | Build a research agent | Sources |

Keep the existing card visuals if desired, but add the output badge and sample task. If card height becomes a problem on mobile, replace the abstract artwork with the sample task; the artwork is decorative, the task is useful.

#### What moves where

- Move sample prompts from `Templates.tsx` into the four skill cards.
- Move category filters? **Delete.** Four cards do not need filters.
- Move template names? **Delete from marketing**, or treat them as example agent names inside the cards. Do not present a second catalog.
- Remove the “Templates” link from `SiteFooter.tsx`.
- `SiteHeader.tsx` already has the correct nav (Skills, How it works, Workspace, Pricing, FAQ) and does not need a Templates link.

#### Fallback if Templates must stay

If Templates are required for SEO or stakeholder reasons:

1. Rename the section **“Example agents.”**
2. Use only the three real Dashboard starters: Slide Smith, Report Writer, Study Coach.
3. Make each CTA prefill the studio, e.g. `/studio?template=slide-smith`, and make the studio read that parameter.
4. Remove the duplicate skill descriptions; the section should show **agent configurations**, not repeat capabilities.
5. Do not say “the agent it builds” unless the link actually builds or prefills it.
6. Reconcile “Quiz Coach” with the runtime: either add a real quiz skill or remove it.

The merge is still the stronger option because it reduces cognitive load and page length.

---

### 3.2 Pricing and beta messaging

#### Canonical phrase

Use exactly: **“Completely free during beta.”**

Long form: **“Everything is completely free during beta.”**  
Post-beta note: **“If we introduce paid plans after beta, we’ll announce them before anything changes.”**

Do not use:

- “Free for students” — implies student verification and possibly permanence.
- “Free to start” — implies a paid tier exists now.
- “One plan, no subscription” — implies permanence.
- “Completely free for students” — combines both problems.
- “Fair use applies” — no rate limiter or quota was found in the app code.

#### Current inconsistencies

| Location | Current copy | Problem |
|---|---|---|
| Hero badge | “Free for students” | Ambiguous; not student-gated.
| Pricing badge | “Free for students” | Same.
| Pricing description | “WriteDown is completely free for students.” | Absolute and student-specific.
| Pricing price line | “$0 one plan, no subscription” | Implies permanent free plan.
| Pricing footnote | “Free while in beta. Fair use applies…” | Contradicts “one plan”; “fair use” is unenforced.
| FAQ free answer | “completely free for students… may introduce paid plans after beta.” | Contradicts the absolute phrasing.
| Final CTA footer | “Free for students…” | Inconsistent with beta.
| Footer | “Free for students.” | Inconsistent with beta.
| AuthScreen | “Free to start” | Implies paid tier now.
| Root metadata | “Free to start.” | Inconsistent with beta.
| Site description | “Free for students.” | Inconsistent with beta.

#### Exact replacements

| Location | Replacement |
|---|---|
| Hero badge | “Completely free during beta” |
| Hero trust row | “No API key · No credit card · Completely free during beta” |
| Pricing badge | “Beta” or “Completely free during beta” |
| Pricing H2 | “Completely free during beta.” |
| Pricing description | “Build and use your agents with no card, no trial timer, and no API key. If we introduce paid plans after beta, we’ll announce them before anything changes.” |
| Price line | “$0” + “during beta” |
| Pricing chips | “AI included” · “No API key” · “No credit card” · “Private workspace when signed in” |
| Pricing footnote | “Beta pricing is temporary. No charge today; we’ll give notice before any change.” |
| Pricing CTA | “Build your first agent” |
| Final CTA footer | “Completely free during beta · No card · No API key” |
| Footer brand blurb | “Build your own AI agents for academic work. Completely free during beta.” |
| AuthScreen trust line | “Completely free during beta · Built for campus · Private when signed in” |
| Root metadata description | “…Completely free during beta.” |
| Site description | “…Completely free during beta.” |

#### FAQ rewrite

**Q: Is Writedown free?**  
A: “Yes — completely free during beta. There is no subscription, no credit card, and no trial timer. If we introduce paid plans after beta, we’ll announce them in advance.”

**Add Q: What happens after beta?**  
A: “We’ll announce any paid plans before beta ends. Your downloads and data export stay available, and nothing changes without notice.”

**Remove:** “Fair use applies so the studio stays fast for everyone.”

If the business wants a fair-use policy, implement a real limit first and state it precisely in the studio and FAQ. Do not claim an unenforced policy.

---

### 3.3 Hero redesign

#### Problems in the current hero

- No source file is shown, even though the prompt says “from my lecture notes.”
- The prompt asks for a deck, but the reply promises a report draft “for the same topic.”
- The second artifact is `Enzyme kinetics.docx`, a different topic.
- “10 slides” appears as an instruction chip and in the reply, but the generator asks for 8–9 content slides plus a cover.
- Two output cards make the product look like it automatically produces multiple artifacts.
- “Private workspace” is shown before the user signs in.

#### Product constraints to respect

- Slide prompt: 8–9 content slides plus a cover; exact count is not guaranteed.
- Report prompt: 6–8 sections, 60–120 words each; no APA formatter or one-page constraint.
- Artifact UI: PPTX and DOCX downloads only.
- Agent model: a skill plus saved instructions, files, and task history.

#### Storyboard

One agent. One attached file. One task. One output. Then proof of reuse.

1. **Agent header**
   - Emoji: 📊
   - Name: “Slide Smith”
   - Subtitle: “Your presentation agent”
   - Badges: `PPT Builder` · `Reusable`

2. **Attachment**
   - File: `lecture-07-dbms-normalization.pdf`
   - State: “Attached”
   - Optional meta: “12 pages” only if the mock is meant to be illustrative; do not imply the product reports page counts.

3. **Instruction chips**
   - “Formal tone”
   - “Speaker notes”
   - “Concise”

4. **User message**
   - “Turn these notes into a deck for Thursday’s seminar.”

5. **Agent reply**
   - “Done. I used your Lecture 7 notes and kept the normalization examples.”

6. **Artifact**
   - `DBMS-Normalization.pptx`
   - Meta: “PPTX · speaker notes”
   - No slide count.

7. **Reuse strip**
   - “Used 4 times · Last run today”
   - Small action: “Run again”
   - Or a compact history: “Cell biology · Mon / DBMS · Today.”

8. **Microcopy**
   - “Same agent. Your instructions. Next task.”

#### Recommended hero copy

- **Badge:** Completely free during beta
- **H1:** Your academic work. Your AI agents. *(keep)*
- **Sub:** Build reusable AI agents for presentations, reports, study, and research. Choose a skill, add your instructions, and give your agent a task — then use it again.
- **Primary CTA:** Build your first agent
- **Secondary CTA:** See how it works
- **Trust row:** No API key · No credit card · Completely free during beta
- **Remove:** “A personal workspace for the academic tasks you want help with.”

#### What to delete

- `INSTRUCTIONS` entry “10 slides.”
- The line “and a report draft for the same topic.”
- The `Enzyme kinetics.docx` output object.
- The second output card.
- Any claim that the demo produced two artifacts from one request.

#### Optional variant

If the product wants to show multi-skill capability, do it as a **second, clearly labeled step**:

> “Next: turn the same notes into a report” → user clicks → `DBMS-Normalization.docx` appears.

Do not show an unrequested second artifact automatically. The current demo’s “magic” reads as a bug, not a feature.

### 3.4 Unsupported claims

Every claim below should be corrected or removed before launch. The standard is simple: **if the current code cannot reliably do it, the marketing page should not promise it.**

| Claim / location | What the product actually does | Severity | Fix |
|---|---|---|---|
| Hero: “10-slide deck,” “10 slides” chip, “Deck ready — 10 slides” | `design.ts` asks for 8–9 content slides plus a cover. Exact count is not guaranteed. | High | Remove counts from the mock, or change the generator to guarantee the count. |
| Hero: report draft “for the same topic” + `Enzyme kinetics.docx` | No report was requested; the artifact is a different topic. | Critical | Show one output only. If multi-output is desired, make it an explicit follow-up action. |
| Templates: “one-page lab report on enzyme kinetics in APA style” | Report prompt produces 6–8 sections at 60–120 words with plain-text references. No APA formatter, no one-page constraint. | High | “Draft a structured lab report on enzyme kinetics as a DOCX.” |
| Templates: “cited summaries” | DuckDuckGo HTML search, top 5 results; the agent summarizes and mentions sources. Not formal citation formatting. | High | “Source-linked summaries” or “summaries with links to the sources it used.” |
| Pricing: “completely free for students,” “one plan, no subscription” | Free during beta; may introduce paid plans after beta; no student verification. | High | “Completely free during beta” + post-beta notice. |
| Pricing/FAQ: “Fair use applies…” | No rate limiter or quota found in the app code. | Medium | Remove until enforced, or state the real limit. |
| Hero/Pricing: “Private workspace” | Guest mode works without signup and is keyed to a device, not an account. | High | “Private workspace when signed in”; explain guest storage in FAQ. |
| How It Works: “ready-to-use output”; AuthScreen/root: “ready-to-submit work” | Outputs are AI drafts and need review. | High | “Editable draft” or “structured draft”; add a review/integrity note. |
| Templates: “personalize the agent it builds” | Link goes to `/studio` with no prefill or build action. | High | Remove “it builds,” or implement real prefill. Better: remove the section. |
| Workspace: Study Coach “builds revision sets”; Dashboard: “Quiz Coach” / practice quizzes | No quiz, flashcard, or study-guide runtime tool is wired up. Chat can review, but there is no dedicated exam generator. | Medium | Use “study explanations and review in chat,” or add a real quiz skill. |
| `SKILL_META.report.description`: “PDF/MD export” | `ArtifactCard` downloads PPTX and DOCX only. | Medium | Correct the internal copy or implement PDF/MD export before surfacing it. |
| AuthScreen: “Your notes stay private” | Signed-in work is account-scoped; guest work is device-scoped; uploaded material is processed by AI. | Medium | “Private when signed in” + a real privacy policy link. |

**Additional claim discipline:**

- “AI included” is accurate in the current deployment (`aiReady: true`), but it depends on a shared Gemini key being configured. Keep it only if production always has a key; otherwise qualify it.
- “No API key” is accurate; a personal Gemini key is optional.
- “No credit card” is accurate.
- “Private workspace” is accurate for signed-in users only.

---

### 3.5 Section-by-section copy

#### Global voice rules

- Use sentence case for CTAs: “Build your first agent,” not “Build Your First Agent.”
- Use **“Completely free during beta”** exactly.
- Use **“editable draft”** or **“structured draft,”** never “ready-to-submit” or “ready-to-use.”
- Use **“source-linked summaries,”** never “cited summaries” or “sources you can cite.”
- Use **“private workspace when signed in,”** never bare “private workspace.”
- Pick one spelling system. The page currently mixes “personalized” and “summarised.” Recommend US spelling: personalized, summarized, organized.
- Pick one brand form. Recommend `Writedown` in prose and lowercase `writedown` only in the wordmark; never `WriteDown`. Confirm before implementation.

#### Header

Current nav is already correct: Skills, How it works, Workspace, Pricing, FAQ. No Templates link. Keep it.

- Keep “Build an agent” as the primary CTA.
- Keep “Sign in” as a quiet secondary action.
- No structural change required.

#### Hero

See section 3.3. Summary:

- Badge: “Completely free during beta.”
- Keep H1.
- Replace subline with the reusable-agent sentence.
- Replace secondary CTA “Explore Skills” with “See how it works” → `#how-it-works`.
- Replace trust row with “No API key · No credit card · Completely free during beta.”
- Replace the demo with the single-output storyboard.
- Remove the vague “A personal workspace…” line.

#### Idea

**Current H2:** “Don’t just use AI. Build an agent that works the way you want.”  
**Current body:** “Every student has different academic needs… WriteDown helps you create personalized agents using available skills…”

**Recommended H2:** “Stop starting from a blank chat box.”

**Recommended body:**  
“Your courses repeat: weekly presentations, lab reports, revision, research briefs. Build an agent once — with your instructions and files — and reuse it for the next task.”

**Recommended supporting line:**  
“A chatbot starts blank. An agent starts with your instructions.”

**Recommended tiles:**

| Tile | Title | Body |
|---|---|---|
| 1 | Presentations | Decks for classes, seminars, and assignments. |
| 2 | Reports | Structured drafts for labs and write-ups. |
| 3 | Study | Explanations and review built from your material. |
| 4 | Research | Source-linked summaries for your brief. |

This section should answer “why an agent instead of a chatbot?” before the Skills section.

#### Skills

**Current eyebrow:** “Available skills”  
**Current H2:** “Start with a skill. Build an agent around your needs.”  
**Current description:** “Use the available skills to create agents for different academic tasks.”

**Recommended eyebrow:** “Skills”  
**Recommended H2:** “Four skills. Agents shaped around your work.”  
**Recommended description:** “Every agent starts with a skill. Choose one, add your instructions, and give it a task. You can change skills later.”

**Card copy:** use the table in section 3.1. Replace generic “Build an agent that helps prepare…” phrasing with input → output language.

**Remove:** Templates section and its four duplicate cards. Move sample prompts into these cards.

#### How It Works

**Current H2:** “From an idea to your own working agent.”  
**Current description:** “Five steps from picking a skill to a finished output you can use.”  
**Current steps:** Choose a skill → Describe what you need → Customize your agent → Give it a task → Get your result.  
**Current CTA:** “Build Your First Agent.”

**Recommended H2:** “From a skill to an agent you can reuse.”  
**Recommended description:** “Set it up once. Then give it the next task.”

**Recommended four steps:**

| Step | Title | Body |
|---|---|---|
| 01 | Choose a skill | Presentations, reports, study, or research. |
| 02 | Shape your agent | Add standing instructions, tone, format, and files. |
| 03 | Give it a task | Ask for the output you need. It works from your material. |
| 04 | Use it again | Keep the agent and skip the setup next time. |

**Remove the CTA from this section.** The hero and pricing already carry the primary action; this section should explain, not repeat.

**Change** “Receive a ready-to-use output” to “Get an editable output” if a result line is retained.

#### Workspace

**Current eyebrow:** “Personal workspace”  
**Current H2:** “One workspace. Multiple agents. Your way of working.”  
**Current description:** “Create and manage multiple agents in your personal workspace…”  
**Current illustration:** agent list, composer, and “Recent agents”; no task history or output history.  
**Current footnote:** “Conceptual illustration of the WriteDown workspace.”  
**Current CTA:** “Open your workspace.”

**Recommended H2:** “A workspace that remembers how you work.”  
**Recommended description:** “See your agents, their instructions, the files you’ve given them, and the work they’ve produced.”

**Recommended changes to the illustration:**

- Show each agent’s standing instructions, not just its name and output type.
- Show a recent task and output per agent, so reuse is visible.
- Replace “builds revision sets” with “explains topics and reviews your material in chat.”
- Replace the composer example “turns my DBMS notes into slides and quizzes” with “turns my DBMS notes into a deck with speaker notes.”
- Add a privacy line: “Signed in? Your workspace is tied to your account. Using guest mode? It stays with this browser — sign in to keep it.”
- Change the footnote to “Preview of the Writedown workspace.”
- Change CTA to “Open the studio” (works for guests and signed-in users).

If the illustration is meant to be conceptual, keep that label. Do not call it “your workspace” as if it were live data.

#### Templates

**Remove the section.** See section 3.1.

If removal is blocked:

- Rename to “Example agents.”
- Use the three real Dashboard starters.
- Make links prefill the studio.
- Remove duplicate skill descriptions.
- Remove “the agent it builds” unless it actually builds.
- Reconcile Quiz Coach with the runtime.

#### Pricing

See section 3.2 for all replacements.

Key points:

- H2: “Completely free during beta.”
- Price: “$0 during beta.”
- Chips: “AI included” · “No API key” · “No credit card” · “Private workspace when signed in.”
- Footnote: “Beta pricing is temporary. No charge today; we’ll give notice before any change.”
- CTA: “Build your first agent.”
- Remove “Fair use applies.”

#### FAQ

Rewrite the free answer per section 3.2. Add “What happens after beta?”

Rewrite the output answer:

**Current:** “You get finished work back: slide decks as PPTX, reports as DOCX, and researched answers with sources you can cite.”  
**Recommended:** “Upload PDF, DOCX, TXT, or Markdown files. Get PPTX decks with speaker notes, DOCX reports, chat explanations, and research summaries with links to the sources used.”

Rewrite the privacy answer:

**Current:** “Your workspace is private to your account and you can export your data at any time…”  
**Recommended:** “If you sign in, your workspace is tied to your account. If you use guest mode, your work stays with this browser/device — sign in to keep it private and portable. You can export your data as JSON. Uploaded material is processed by AI to produce your work; we don’t sell your files.”

Rewrite the chatbot answer:

**Current:** “…so you can hand it the same kind of task again and get a consistent, ready-to-use output.”  
**Recommended:** “A chatbot starts blank. An agent keeps your instructions and files, so the next task starts closer to done.”

Optional new FAQ:

**Q: Can I use outputs for graded work?**  
A: “Use agents to draft, study, and organize. Review and edit everything, and follow your institution’s rules.”

#### Final CTA

**Current H2:** “Ready to build your first AI agent?”  
**Current body:** “Start with a skill, make it your own, and let it help with your academic work.”  
**Current footer:** “Free for students · Your agents, your instructions, your workspace.”

**Recommended H2:** “Build it once. Use it all term.”  
**Recommended body:** “Choose a skill, add your instructions, and give your agent its first task.”  
**Recommended CTA:** “Build your first agent” + “Sign in.”  
**Recommended footer:** “Completely free during beta · No card · No API key.”

#### Footer

- Remove the Templates link.
- Change brand blurb to “Build your own AI agents for academic work. Completely free during beta.”
- Replace “coming soon” legal links with real Privacy and Terms pages, or remove the links.
- Keep “Built for students, by people who survived finals.” It is human and on-brand.
- Confirm brand casing.

#### Metadata and AuthScreen

**Root layout (`src/app/layout.tsx`):**
- Title: “Writedown — Build your own AI agents for academic tasks.”
- Description: “Build reusable AI agents for presentations, reports, study, and research. Completely free during beta.”
- Remove “Notes in. Ready-to-submit work out.”

**Marketing layout / `src/lib/site.ts`:**
- Update description to beta language.
- Keep agent-builder title.
- Ensure `NEXT_PUBLIC_SITE_URL` is set in production so a canonical URL is emitted.

**AuthScreen (`src/components/AuthScreen.tsx`):**
- Replace “AI study studio” with “Academic agent builder.”
- Replace “Notes in. Decks, reports, and better grades out.” with “Notes in. Editable drafts out.”
- Replace “Writedown turns your lecture notes into ready-to-submit work…” with “Writedown helps you build agents for decks, reports, study, and research.”
- Replace “Free to start” with “Completely free during beta.”
- Replace “Your notes stay private” with “Private when signed in.”
- Replace the demo’s “10 slides · ready” with “PPTX · speaker notes.”
- Remove the “10-slide” prompt; use “Turn these notes into a deck for Thursday’s seminar.”

**Dashboard (`src/components/Dashboard.tsx`):**
- Decide whether templates are a product feature. If yes, align them with landing skills and make them prefill the agent composer (they already call `applyPrompt`).
- Replace “Quiz Coach” with a real skill-backed starter, or add a quiz runtime first.
- Keep the three templates consistent with any marketing examples.

**`src/lib/types.ts`:**
- Either expose `flashcards`, `quiz`, and `study_guide` as real skills or hide them from user-facing UI.
- Correct `SKILL_META.report.description` to “Word (.docx) export” until PDF/Markdown export exists.
- Ensure “Chat” is labeled consistently: `SKILL_META.chat.label` is “Q&A Tutor,” while the landing says “Study Assistant.” Pick one user-facing name.

---

### 3.6 Final page structure

**Recommended order:**

1. **Hero** — promise + one-agent demo + reuse proof.  
   CTA: Build your first agent / See how it works.
2. **Idea** — why agents beat blank chats.  
   No CTA.
3. **Skills** — four capabilities, merged with sample prompts.  
   Card CTAs: Build a presentation/report/study/research agent.
4. **Workspace** — what reuse looks like; guest/sign-in privacy nuance.  
   CTA: Open the studio.
5. **How It Works** — four setup steps.  
   No CTA.
6. **Pricing** — beta clarity.  
   CTA: Build your first agent.
7. **FAQ** — pricing, outputs, privacy, agent vs chatbot.
8. **Final CTA** — close.  
   CTA: Build your first agent / Sign in.

**Why Workspace before How It Works:** after showing the four skills, show the payoff — a saved agent and its history — before explaining setup. If the current order is preferred, keep How It Works before Workspace; the merge and copy fixes matter more than the swap.

**Removed:** Templates.

**Expected page height:** roughly 7.5–8 desktop screens and 11–12 mobile screens after removing Templates, collapsing How It Works to four steps, and tightening hero copy. Re-measure after implementation; do not treat these as hard targets.

**CTA map after changes:**

| Location | CTA |
|---|---|
| Header | Build an agent |
| Hero | Build your first agent / See how it works |
| Skills | Build a presentation agent, Build a report agent, Build a study agent, Build a research agent |
| Workspace | Open the studio |
| How It Works | none |
| Pricing | Build your first agent |
| Final CTA | Build your first agent / Sign in |

This reduces repeated identical primary CTAs from four to three and gives each section a distinct next action.

## 4. Implementation plan

### 4.1 Phase 0 — approvals and copy lock

**Goal:** freeze decisions before touching code.

- Confirm D1–D6 from section 2.
- Lock the canonical strings:
  - “Completely free during beta.”
  - “Build your first agent.”
  - “Editable draft.”
  - “Source-linked summaries.”
  - “Private workspace when signed in.”
- Confirm brand casing.
- Confirm whether P4 functional work is in scope.
- Create a short copy checklist from section 3.5 and use it in review.

**Exit criteria:** all decisions recorded; no open copy questions that would block implementation.

---

### 4.2 Phase 1 — P0 credibility fixes

**Goal:** remove the claims and demos that undermine trust.

#### 1. Hero

**File:** `src/components/landing/Hero.tsx`

- Replace the `OUTPUTS` array with a single PPTX artifact.
- Add an attached-file row for `lecture-07-dbms-normalization.pdf`.
- Change the user prompt to “Turn these notes into a deck for Thursday’s seminar.”
- Change the reply to “Done. I used your Lecture 7 notes and kept the normalization examples.”
- Remove “10 slides” from `INSTRUCTIONS`; use “Formal tone,” “Speaker notes,” “Concise.”
- Remove the “report draft for the same topic” sentence.
- Add a reuse strip: “Used 4 times · Last run today” + “Run again.”
- Update the badge to “Completely free during beta.”
- Update the subline to the reusable-agent sentence.
- Replace “Explore Skills” with “See how it works” → `#how-it-works`.
- Replace the trust row with “No API key · No credit card · Completely free during beta.”
- Remove the “A personal workspace…” paragraph.

**Acceptance:** the mock shows one input, one task, one output, and one reuse cue. No exact slide count. No second topic.

#### 2. Pricing

**File:** `src/components/landing/Pricing.tsx`

- Badge → “Beta” or “Completely free during beta.”
- H2 → “Completely free during beta.”
- Description → beta + post-beta notice.
- Price line → “$0” + “during beta.”
- Chips → “AI included,” “No API key,” “No credit card,” “Private workspace when signed in.”
- Remove “Fair use applies…”
- Footnote → “Beta pricing is temporary. No charge today; we’ll give notice before any change.”
- CTA → “Build your first agent.”

**Acceptance:** no “one plan,” “no subscription,” “free for students,” or “fair use” on the section.

#### 3. FAQ

**File:** `src/lib/faq.ts`

- Rewrite the free answer.
- Add “What happens after beta?”
- Rewrite the output answer: PPTX/DOCX/chat/source-linked summaries; no “sources you can cite.”
- Rewrite the privacy answer: signed-in vs guest; JSON export; AI processing.
- Rewrite the chatbot answer: “A chatbot starts blank. An agent keeps your instructions and files.”
- Add optional “Can I use outputs for graded work?”
- Remove “Fair use applies.”

**Acceptance:** FAQ text matches the capabilities in `runtime.ts`, `design.ts`, and `ArtifactCard.tsx`.

#### 4. Remove Templates

**Files:**

- `src/components/landing/Templates.tsx` — delete or leave unreferenced until Phase 2.
- `src/app/(marketing)/page.tsx` — remove import and `<Templates />`.
- `src/components/landing/SiteFooter.tsx` — remove “Templates” link.

**Acceptance:** no `#templates` link remains; the page compiles without the component.

#### 5. Beta consistency in Final CTA and footer

**Files:**

- `src/components/landing/FinalCTA.tsx`
- `src/components/landing/SiteFooter.tsx`

- Replace “Free for students” with “Completely free during beta.”
- Update the Final CTA footer line.
- Update the footer brand blurb.

**Exit criteria for Phase 1:** no critical contradiction remains on the first screen, pricing, or FAQ.

---

### 4.3 Phase 2 — structure and narrative

**Goal:** make the page read as one story: agent builder, not document generator.

#### 1. Merge Skills and Templates

**File:** `src/components/landing/SkillsShowcase.tsx`

- Update eyebrow, H2, and description.
- Rewrite four card descriptions around input → output.
- Add output badges: PPTX, DOCX, Chat, Sources.
- Add one sample task per card (moved from Templates).
- Update CTAs to “Build a presentation agent,” etc.
- Keep `/studio` links for now; P4 can add prefill.

**Acceptance:** four cards, no duplicate section, no generic “helps prepare” phrasing.

#### 2. Idea

**File:** `src/components/landing/Idea.tsx`

- H2 → “Stop starting from a blank chat box.”
- Body → recurring academic work + build once/reuse.
- Add “A chatbot starts blank. An agent starts with your instructions.”
- Tighten the four tiles to Presentations, Reports, Study, Research.

**Acceptance:** the section explains why an agent, not just what the product does.

#### 3. How It Works

**File:** `src/components/landing/HowItWorks.tsx`

- Collapse five steps to four.
- New steps: Choose a skill → Shape your agent → Give it a task → Use it again.
- Remove the CTA block.
- Change “ready-to-use output” to “editable output” if a result line remains.

**Acceptance:** four steps; no CTA; the word “reuse” appears.

#### 4. Workspace

**File:** `src/components/landing/WorkspacePreview.tsx`

- Update H2 and description.
- Show standing instructions and a recent output per agent, not just names.
- Replace “builds revision sets” with chat-based review.
- Replace the “slides and quizzes” composer example.
- Add signed-in vs guest privacy line.
- Footnote → “Preview of the Writedown workspace.”
- CTA → “Open the studio.”

**Acceptance:** the illustration demonstrates reuse and does not promise quiz/flashcard tools.

#### 5. Final CTA

**File:** `src/components/landing/FinalCTA.tsx`

- H2 → “Build it once. Use it all term.”
- Body → “Choose a skill, add your instructions, and give your agent its first task.”
- Footer → “Completely free during beta · No card · No API key.”
- Keep “Build your first agent” + “Sign in.”

#### 6. Footer

**File:** `src/components/landing/SiteFooter.tsx`

- Remove Templates.
- Update brand blurb.
- Replace coming-soon legal links with real pages or remove.
- Confirm brand casing.

#### 7. Optional page reorder

**File:** `src/app/(marketing)/page.tsx`

- Optionally move `<WorkspacePreview />` before `<HowItWorks />`.
- If not, keep current order; the copy changes are the priority.

**Exit criteria for Phase 2:** page height is materially reduced; every section has a distinct job; no duplicate capability catalog.

---

### 4.4 Phase 3 — cross-surface consistency

**Goal:** the agent-builder story and beta language survive the click into sign-up and the studio.

| File | Change |
|---|---|
| `src/lib/site.ts` | Description → “Build reusable AI agents for presentations, reports, study, and research. Completely free during beta.” |
| `src/app/(marketing)/layout.tsx` | Uses `SITE_DESCRIPTION`; verify canonical URL is emitted when `NEXT_PUBLIC_SITE_URL` is set. |
| `src/app/(marketing)/opengraph-image.tsx` | Update any “Free for students” text; keep four skill chips. |
| `src/app/layout.tsx` | Title/description → agent builder + beta; remove “ready-to-submit.” |
| `src/components/AuthScreen.tsx` | Replace “AI study studio,” “better grades,” “ready-to-submit,” “Free to start,” “Your notes stay private,” and the 10-slide demo. |
| `src/components/Dashboard.tsx` | Align starter templates with landing; remove or replace Quiz Coach unless a quiz runtime exists. |
| `src/lib/types.ts` | Hide unused skills or implement them; correct PDF/MD export claim; align “Q&A Tutor” vs “Study Assistant” naming. |
| `src/components/GuestBanner.tsx` | If needed, clarify guest storage: work is tied to this browser/device; sign in to keep it. |
| Legal pages | Publish Privacy and Terms, or remove the footer links. |

**Acceptance:** no “ready-to-submit,” “better grades,” “Free to start,” or “Free for students” in user-facing copy.

---

### 4.5 Phase 4 — optional product-alignment work

Only do these if the business wants the marketing claims to become true. They are not copy changes.

| Capability | Files | Work | Then the copy can say |
|---|---|---|---|
| Exact 10-slide decks | `src/lib/design.ts`, generation/runtime | Enforce 10 total slides (cover + 9 content) or a configurable exact count. | “10-slide deck” |
| APA-style reports | `src/lib/design.ts`, report formatter | Add APA formatting rules and validation. | “APA style” |
| One-page reports | `src/lib/design.ts`, report formatter | Add a one-page constraint and check output length. | “One-page report” |
| Formal citations | `src/lib/runtime.ts`, research prompt | Format citations consistently and verify links. | “Cited summaries” |
| Template prefill | `src/components/Dashboard.tsx`, studio page, URL params | Read `?template=` and prefill the composer. | “Start from a template” |
| PDF/Markdown export | `src/components/ArtifactCard.tsx`, export API | Add real download formats. | “PDF/MD export” |
| Quiz/flashcard skills | `src/lib/types.ts`, runtime, dashboard | Wire real quiz/flashcard tools. | “Quiz Coach,” “revision sets” |
| Guest privacy | auth/data layer, `GuestBanner` | Clarify or change guest storage model. | “Private workspace” for guests |

**Recommendation:** ship P0–P3 first. Do not hold the landing page hostage to P4. Remove the unsupported claims now; add them back only when the capability ships.

---

### 4.6 File-by-file change list

#### Landing components

| File | Phase | Change |
|---|---|---|
| `src/components/landing/Hero.tsx` | P0 | Rewrite demo, subline, trust row, CTAs; remove second artifact and slide count. |
| `src/components/landing/Pricing.tsx` | P0 | Beta language, chips, footnote, CTA; remove fair use. |
| `src/lib/faq.ts` | P0 | Free/after-beta/output/privacy/chatbot answers. |
| `src/components/landing/Templates.tsx` | P0/P1 | Delete, or repurpose as real example agents. |
| `src/app/(marketing)/page.tsx` | P0/P1 | Remove Templates import/render; optional reorder. |
| `src/components/landing/SiteFooter.tsx` | P0/P1 | Remove Templates; beta blurb; legal links. |
| `src/components/landing/SkillsShowcase.tsx` | P1 | Merged Skills copy, output badges, sample tasks. |
| `src/components/landing/Idea.tsx` | P1 | New H2/body/tiles; chatbot contrast. |
| `src/components/landing/HowItWorks.tsx` | P1 | Four steps; remove CTA; editable-output wording. |
| `src/components/landing/WorkspacePreview.tsx` | P1 | Reuse proof, privacy nuance, quiz claims removed. |
| `src/components/landing/FinalCTA.tsx` | P1 | New H2/body/footer. |
| `src/components/landing/SiteHeader.tsx` | Verify | Already correct; no Templates link. Confirm CTA casing. |

#### Shared metadata and sign-up

| File | Phase | Change |
|---|---|---|
| `src/lib/site.ts` | P3 | Beta description. |
| `src/app/(marketing)/layout.tsx` | P3 | Verify metadata/canonical. |
| `src/app/(marketing)/opengraph-image.tsx` | P3 | Update any “Free for students” text. |
| `src/app/layout.tsx` | P3 | Agent-builder title/description; remove “ready-to-submit.” |
| `src/components/AuthScreen.tsx` | P3 | Agent positioning, editable drafts, beta, privacy nuance. |
| `src/components/Dashboard.tsx` | P3 | Align starter templates; remove/replace Quiz Coach. |
| `src/lib/types.ts` | P3 | Hide unused skills; fix PDF/MD export claim; naming. |
| `src/components/GuestBanner.tsx` | P3 | Guest privacy wording, if needed. |

#### Optional product work

| File | Phase | Change |
|---|---|---|
| `src/lib/design.ts` | P4 | Exact slide count, APA, one-page constraints. |
| `src/lib/runtime.ts` | P4 | Citation formatting, quiz/flashcard tools. |
| `src/components/ArtifactCard.tsx` | P4 | PDF/Markdown export. |
| Export API routes | P4 | Corresponding server support. |
| Studio page / URL params | P4 | Template prefill. |

---

### 4.7 Acceptance criteria

#### Content truthfulness

- [ ] No “10 slides” in hero unless the generator guarantees 10.
- [ ] No report artifact in the hero unless the user asks for a report.
- [ ] No “APA style” or “one-page” unless implemented.
- [ ] No “cited summaries” or “sources you can cite” unless citations are formatted.
- [ ] No “ready-to-submit” or “ready-to-use” for AI drafts.
- [ ] No “Fair use” unless a real limit exists.
- [ ] “Private workspace” is qualified for guest mode.
- [ ] No quiz/flashcard/revision-set promises unless the runtime supports them.

#### Pricing consistency

- [ ] “Completely free during beta” appears in hero, pricing, FAQ, final CTA, footer, metadata, and AuthScreen.
- [ ] No “Free for students,” “Free to start,” “one plan, no subscription,” or “completely free for students.”
- [ ] Post-beta notice is present in pricing and FAQ.

#### Structure and UX

- [ ] Templates section removed; no `#templates` links.
- [ ] Skills has four cards with output badges and sample tasks.
- [ ] How It Works has four steps and no CTA.
- [ ] Page height is reduced on desktop and mobile.
- [ ] Primary CTA labels are consistent sentence case.
- [ ] Every CTA resolves to `/studio`, `/login`, or a real section anchor.
- [ ] No horizontal overflow at 390px, 768px, 1024px, 1440px.

#### Accessibility

- [ ] One `h1`; logical heading order.
- [ ] Decorative mock elements remain `aria-hidden`; the demo has a useful accessible label.
- [ ] Links have visible focus states.
- [ ] No duplicate IDs after removing Templates.
- [ ] The page still has a working skip link.

#### SEO

- [ ] Marketing title/description match the new positioning.
- [ ] Canonical URL is emitted in production.
- [ ] FAQ JSON-LD matches the updated FAQ text.
- [ ] OG image text matches beta language.
- [ ] No stale “ready-to-submit” metadata on non-marketing routes.

#### Build

- [ ] `npm run lint` passes.
- [ ] `npm run build` passes.
- [ ] No unused imports after deleting Templates.
- [ ] No broken links or 404s.

---

### 4.8 Test plan

1. **Static copy check**
   - Search `src` for banned phrases:
     - `Free for students`
     - `Free to start`
     - `one plan, no subscription`
     - `completely free for students`
     - `Fair use`
     - `ready-to-submit`
     - `ready-to-use`
     - `10 slides`
     - `APA style`
     - `one-page`
     - `cited summaries`
     - `sources you can cite`
     - `revision sets`
     - `Quiz Coach`
   - Review each remaining match and justify or replace it.

2. **Visual regression**
   - Playwright screenshots at 1440×900 and 390×844, full page.
   - Measure section heights before/after.
   - Confirm no overlap, clipping, or horizontal scroll.

3. **Link check**
   - Header: `#skills`, `#how-it-works`, `#workspace`, `#pricing`, `#faq`.
   - Hero: `/studio`, `#how-it-works`.
   - Skills: four `/studio` links.
   - Workspace: `/studio`.
   - Pricing: `/studio`.
   - Final CTA: `/studio`, `/login`.
   - Footer: all links.
   - Legal links: only if pages exist.

4. **Metadata check**
   - Fetch the deployed page and inspect `<title>`, description, canonical, OG tags, and JSON-LD.
   - Confirm FAQ JSON-LD uses the new answers.

5. **Auth/guest check**
   - Open `/studio` without sign-in; confirm guest flow still works.
   - Confirm guest privacy copy is accurate.
   - Sign in; confirm account workspace copy is accurate.

6. **Accessibility smoke test**
   - Keyboard tab through header, hero, skills, pricing, final CTA.
   - Confirm mobile menu focus trap still works.
   - Confirm the demo’s accessible name describes the single-output flow.

7. **Deploy verification**
   - Verify the deployed commit matches the tested build.
   - Repeat the metadata and screenshot checks on the live URL.

---

### 4.9 Risks and mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Removing Templates breaks inbound `#templates` links | Low | Check analytics; temporarily keep an anchor on Skills or add a redirect note. Update footer. |
| “Free during beta” reduces sign-up conversion vs “Free for students” | Medium | Keep “Built for students” as positioning; test copy variants after launch. Honesty is worth more than a short-term lift. |
| Removing “ready-to-submit” weakens the value proposition | Medium | Replace with “editable draft” and emphasize speed/structure: “a structured first draft in minutes.” |
| Merging Templates loses useful sample prompts | Low | Preserve them inside skill cards. |
| AuthScreen changes affect sign-up conversion | Medium | Ship separately; A/B test if traffic allows. |
| Product team wants to keep unsupported claims | Medium | Gate them behind P4: add the claim only when the capability ships. |
| Brand casing decision is unresolved | Medium | Confirm before implementation; do not mix forms in the meantime. |
| Scope creep into runtime changes | High | Keep P0–P3 copy-only; P4 is a separate project. |

### 4.10 Rollback

- Implement in small commits per phase.
- P0 (hero, pricing, FAQ, Templates removal) is independently revertible.
- P1 (Skills/Idea/How It Works/Workspace/Final CTA) is independently revertible.
- P3 (metadata/AuthScreen) is independently revertible.
- No database migration or data change is required for P0–P3.

---

## 5. Appendix

### A. Canonical copy deck

Use these strings verbatim unless a section-specific variant is noted.

**Pricing / beta**

- Completely free during beta.
- No API key. No credit card. No trial timer.
- If we introduce paid plans after beta, we’ll announce them before anything changes.
- $0 during beta.
- Beta pricing is temporary. No charge today; we’ll give notice before any change.

**Hero**

- Your academic work. Your AI agents.
- Build reusable AI agents for presentations, reports, study, and research. Choose a skill, add your instructions, and give your agent a task — then use it again.
- Build your first agent.
- See how it works.
- Same agent. Your instructions. Next task.

**Skills**

- Four skills. Agents shaped around your work.
- Every agent starts with a skill. Choose one, add your instructions, and give it a task. You can change skills later.
- Build a presentation agent.
- Build a report agent.
- Build a study agent.
- Build a research agent.

**How It Works**

- From a skill to an agent you can reuse.
- Set it up once. Then give it the next task.
- Choose a skill. Shape your agent. Give it a task. Use it again.

**Workspace**

- A workspace that remembers how you work.
- Signed in? Your workspace is tied to your account. Using guest mode? It stays with this browser — sign in to keep it.
- Open the studio.

**Final CTA**

- Build it once. Use it all term.
- Completely free during beta · No card · No API key.

**Trust / privacy**

- Private workspace when signed in.
- Source-linked summaries.
- Editable drafts.

### B. Banned phrase list

Remove or justify every occurrence:

- Free for students
- Free to start
- Completely free for students
- One plan, no subscription
- Fair use
- Ready-to-submit
- Ready-to-use
- 10 slides (unless guaranteed)
- APA style (unless implemented)
- One-page (unless implemented)
- Cited summaries
- Sources you can cite
- Revision sets
- Quiz Coach (unless a quiz runtime exists)
- PDF/MD export (unless implemented)
- WriteDown (pick one brand form)
- personalised / summarised (pick one spelling system)

### C. Current file inventory

**Landing**
- `src/components/landing/Hero.tsx`
- `src/components/landing/Idea.tsx`
- `src/components/landing/SkillsShowcase.tsx`
- `src/components/landing/HowItWorks.tsx`
- `src/components/landing/WorkspacePreview.tsx`
- `src/components/landing/Templates.tsx`
- `src/components/landing/Pricing.tsx`
- `src/components/landing/FinalCTA.tsx`
- `src/components/landing/SiteHeader.tsx`
- `src/components/landing/SiteFooter.tsx`
- `src/components/landing/FAQ.tsx`
- `src/components/landing/SectionHeading.tsx`
- `src/components/landing/Reveal.tsx`
- `src/components/landing/HorizontalReveal.tsx`

**Page and metadata**
- `src/app/(marketing)/page.tsx`
- `src/app/(marketing)/layout.tsx`
- `src/app/(marketing)/opengraph-image.tsx`
- `src/app/layout.tsx`
- `src/lib/site.ts`
- `src/lib/faq.ts`

**Adjacent product surfaces**
- `src/components/AuthScreen.tsx`
- `src/components/Dashboard.tsx`
- `src/components/ArtifactCard.tsx`
- `src/components/GuestBanner.tsx`
- `src/lib/types.ts`
- `src/lib/design.ts`
- `src/lib/runtime.ts`

### D. Open questions

1. Do we remove Templates, or keep it as real prebuilt agents?
2. Is “Completely free during beta” the final business wording, or should it be “Free during beta”?
3. Is the product willing to change the hero to a single-output demo, or does it want to show multi-skill output?
4. What is the canonical brand casing: `Writedown`, `WriteDown`, or lowercase `writedown`?
5. Is P4 in scope now, or is this a copy-only pass?
6. Should guest mode remain a first-class path, or should the studio require sign-in for privacy-sensitive work?
7. Are Privacy and Terms pages ready to publish, or should the footer links be removed for now?
8. Does the business want a real fair-use/rate-limit policy? If yes, what are the limits?

### E. Evidence summary

- Live page measured at 1440×900: 8,789px, 9.8 screens.
- Live page measured at 390×844: 11,953px, 14.2 screens.
- Live `/api/auth/me` with a device ID returned a guest user and `aiReady: true`.
- `ArtifactCard` supports PPTX and DOCX downloads only.
- `design.ts` asks for 8–9 content slides plus a cover.
- Report generation produces 6–8 sections at 60–120 words with plain-text references.
- Research uses DuckDuckGo HTML, top 5 results, and source mentions.
- No rate limiter or quota was found in the app code.
- Landing Templates has four cards; Dashboard has three; Quiz Coach is not backed by a quiz runtime.
- SiteHeader nav is already correct and does not link to Templates; SiteFooter still does.

---

**End of plan.**  
No source files were modified. This document is the implementation reference for the build phase.



