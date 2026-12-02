# WriteDown Landing Page Redesign — Audit & Implementation Plan

## 1. Project Architecture Summary

**Framework:** Next.js 16.4.6 (App Router, React 19.3.0)
**Styling:** Tailwind CSS 4.3.3 (CSS-first config via `@theme inline`)
**Animation:** Framer Motion 14.14.0
**Deployment:** Cloudflare Workers via OpenNext
**Database:** Cloudflare D1 via Drizzle ORM
**Fonts:** Inter (body) + Space Grotesk (display) via `next/font/google`
**Icons:** Custom SVG icon set in `src/components/Icons.tsx`

### Route Structure
| Route | Purpose |
|---|---|
| `/` | Marketing landing page (route group `(marketing)`) |
| `/login` | Authentication (sign in / sign up) |
| `/studio` | Main app workspace (SPA-style, client-rendered) |
| `/api/auth/*` | Auth endpoints |
| `/api/agents/*` | Agent CRUD + chat + uploads |
| `/api/uploads/*` | File upload/delete |
| `/api/account/*` | Account management |

### Design System
- **Landing page:** Scoped dark theme via `.landing` class — independent of app light/dark mode
- **App (studio):** Light/dark theme toggle via `dark` class on `<html>`
- **Landing colors:** `--night: #07080d`, `--night-soft: #0f1118`, `--accent-lime: #d7f75b`, `--accent-indigo: #7c6dff`, `--accent-coral: #ff7a59`, `--soft-white: #f4f5f9`
- **App colors:** `--paper`, `--surface`, `--ink`, `--primary: #5b4bff` (light) / `#7c6dff` (dark)
- **Typography:** Space Grotesk for headings (`font-display`), Inter for body
- **Grid pattern:** `.landing-grid` (40px grid lines), `.landing-dots` (22px dot pattern)
- **Motion tokens:** `EASE_OUT = [0.16, 1, 0.3, 1]`, durations: fast 0.18s, base 0.3s, slow 0.5s

---

## 2. Existing Landing Page Analysis

### Current Section Order
1. **Hero** — "Notes in. Ready-to-submit work out." + CTA + product preview mock
2. **FileStrip** — Marquee of supported file formats (PDF, DOCX, TXT, MD → PPTX, DOCX)
3. **ProductDemo** — Interactive 3-tab demo (slides/report/research) with typing animation
4. **FeatureBento** — 7-card bento grid of features
5. **HowItWorks** — 3-step vertical timeline
6. **Templates** — Filterable template cards (4 templates)
7. **Comparison** — Table comparing generic AI chat vs Writedown
8. **Pricing** — Free plan card + "Why free?" sidebar
9. **FAQ** — Native `<details>` accordion (8 items)
10. **FinalCTA** — "Stop starting from a blank page" + CTAs
11. **StickyBottomCTA** — Mobile-only floating CTA bar
12. **SiteFooter** — 4-column footer

### Strengths
- Strong visual identity (dark, lime accent, grid pattern)
- Well-structured component architecture
- Good accessibility (skip links, focus traps, reduced motion, ARIA)
- Framer Motion reveals with static-first fallback
- Responsive: mobile menu, horizontal scroll templates, comparison cards
- SEO: JSON-LD, OpenGraph image, sitemap, robots

### Weaknesses & Problems

#### Product Positioning
- **Hero headline "Notes in. Ready-to-submit work out."** positions WriteDown as a notes-to-document converter, NOT as an AI agent builder. This directly contradicts the product's central positioning: "Build your own AI agents that handle your academic tasks."
- The subheadline reinforces the wrong message: "Turn lecture notes and rough ideas into slide decks..." — again, notes-in-work-out, not agent-building.
- The hero product preview shows notes → outputs, not agent creation.
- FileStrip reinforces the notes-converter framing.
- The word "agent" barely appears above the fold.

#### Messaging Gaps
- The four core skills (PPT Builder, Report Builder, Study Assistant, Research Assistant) are not clearly presented as the product's building blocks.
- The "describe your agent in natural language" flow — the actual core UX — is not the hero message.
- "Customize your agents using personal instructions and preferences" is buried in the Features bento.
- "Manage multiple agents in your private workspace" is not prominent.

#### UX Problems
- **Too many sections** (12 including footer) — decision fatigue, long scroll before reaching CTA.
- **ProductDemo is overly complex** — auto-playing typing animation with pause/play, 3 tabs, progress bar. Heavy for a landing page demo. The "mock" disclaimer at the bottom undermines trust.
- **Comparison section** is generic ("A studio, not a chat box") — doesn't mention the four skills or agent-building.
- **Templates section** shows 4 templates but doesn't connect them to the skill system.
- **Pricing section** is a single free card — overkill for a free product. Could be a simple banner.
- **FAQ** has 8 items — some are redundant (free/key/catch all cover similar ground).
- **StickyBottomCTA** on mobile can be annoying and overlaps content.
- **No social proof** — no testimonials, user count, or trust signals beyond "No API key / No credit card."

#### Visual Inconsistencies
- Minor: Footer has a graduation cap emoji (🎓) which is the only emoji in the landing page — inconsistent with the otherwise clean SVG icon system.
- ProductDemo's mock input field with "Demo preview — messages are simulated" text feels unfinished.
- FileStrip marquee is decorative but adds little value — it's a full section for file format chips.

#### Missing Sections
- **No clear "Build Your Agent" section** showing the agent creation flow.
- **No skills showcase** — the four skills (PPT Builder, Report Builder, Study Assistant, Research Assistant) deserve their own section.
- **No workspace preview** — students can't see what their personal workspace looks like.
- **No "How it works" that matches the actual flow** — current steps are "describe → upload → download" but the real flow is "describe → customize → give tasks → get outputs."
- **No trust/social proof section.**

---

## 3. Existing Routes & Functionality

### Verified Routes
| Route | Status | Notes |
|---|---|---|
| `/` | ✅ Working | Marketing landing page |
| `/login` | ✅ Working | Auth screen, redirects to `/studio` on success |
| `/studio` | ✅ Working | Full workspace SPA — requires auth (shows AuthScreen if not logged in) |
| `/studio` (guest) | ✅ Working | Guest mode available via AuthScreen |
| `/api/auth/me` | ✅ Working | Returns user + aiReady status |
| `/api/auth/login` | ✅ Working | Email/password login |
| `/api/auth/signup` | ✅ Working | Email/password registration |
| `/api/auth/logout` | ✅ Working | Session clear |
| `/api/agents` | ✅ Working | GET (list) + POST (create from description) |
| `/api/agents/:id` | ✅ Working | PATCH (edit) + DELETE |
| `/api/agents/:id/chat` | ✅ Working | POST message → AI reply + artifacts |
| `/api/agents/:id/messages` | ✅ Working | GET chat history |
| `/api/agents/:id/uploads` | ✅ Working | GET/POST file uploads |
| `/api/uploads` | ✅ Working | GET all uploads |
| `/api/uploads/:id` | ✅ Working | DELETE upload |
| `/api/account/*` | ✅ Working | Account deletion, data export |

### Agent Creation Flow
1. User describes agent in plain English (Dashboard textarea or CreateAgentModal)
2. `POST /api/agents` with `{ description }` → AI generates name, emoji, tagline, instructions, skills
3. Agent appears in sidebar + dashboard
4. User can edit via EditAgentModal (name, emoji, tagline, instructions, skills)

### Skills System
7 skills defined in `types.ts`: `ppt`, `report`, `flashcards`, `quiz`, `study_guide`, `web`, `chat`
- The marketing page only mentions 4: PPT, Report, Study (chat/quiz/guide), Research (web)
- EditAgentModal shows all 7 as toggleable skills

### Workspace Features
- **Dashboard:** Quick actions, prompt chips, recent agents, templates
- **ChatPanel:** Per-agent chat with file uploads, artifact rendering
- **HistoryView:** All agents grid
- **FilesView:** All uploaded files across agents
- **SettingsModal:** Account, appearance (theme), AI (personal Gemini key), data export

---

## 4. Design Problems & Opportunities

### Problems
1. **Positioning mismatch:** Hero says "notes → work" but product is "build AI agents"
2. **Information overload:** 12 sections is too many for a free product landing page
3. **No skills showcase:** The four skills are the product's core building blocks but aren't presented
4. **No workspace visual:** Students can't see what they're signing up for
5. **Weak above-the-fold:** Hero doesn't communicate "build your own AI agent"
6. **Over-engineered demo:** ProductDemo is complex for what it communicates
7. **Generic comparison:** Doesn't differentiate on the agent-building premise
8. **Redundant pricing:** Single free plan doesn't need a full pricing section

### Opportunities
1. **Lead with agent-building:** Hero should say "Build your own AI agents for academic tasks"
2. **Show the four skills:** Dedicated section with PPT Builder, Report Builder, Study Assistant, Research Assistant
3. **Show the workspace:** Visual preview of the studio dashboard
4. **Simplify:** Cut from 12 sections to ~8 focused sections
5. **Strengthen CTA:** Every section should drive to `/studio`
6. **Add trust signals:** "Free for students," "No credit card," "Private workspace"
7. **Better how-it-works:** Match the real flow: describe → customize → assign tasks → get work

---

## 5. Proposed Landing Page Structure

### New Section Order (8 sections + header/footer)

1. **SiteHeader** (keep, minor nav updates)
2. **Hero** — "Build your own AI agents for academic tasks" + subhead + CTA + agent card preview
3. **SkillsShowcase** (NEW) — Four skill cards: PPT Builder, Report Builder, Study Assistant, Research Assistant
4. **HowItWorks** (REDESIGN) — 4 steps: Describe → Customize → Assign tasks → Get finished work
5. **WorkspacePreview** (NEW) — Visual mock of the studio dashboard showing agents, files, chat
6. **Templates** (KEEP, minor update) — Template cards that map to skills
7. **Pricing** (SIMPLIFY) — Single banner: "Free while in beta. No credit card. No API key."
8. **FAQ** (KEEP, trim to 5-6 items)
9. **FinalCTA** (KEEP, update copy)
10. **SiteFooter** (KEEP, remove emoji)

### Removed Sections
- **FileStrip** — Fold file format info into SkillsShowcase or HowItWorks
- **ProductDemo** — Replace with simpler WorkspacePreview (static, no typing animation)
- **FeatureBento** — Content absorbed into SkillsShowcase + WorkspacePreview
- **Comparison** — Cut; the positioning speaks for itself
- **StickyBottomCTA** — Remove; FinalCTA is sufficient

---

## 6. Detailed Implementation Plan

### Phase 1: New Components

#### 1A. `SkillsShowcase.tsx` (NEW)
- Section heading: eyebrow "Four skills. Endless agents." / title "What can your agents do?"
- 4-card grid (2×2 desktop, 1-col mobile):
  - **PPT Builder** (lime accent, SlidesIcon) — "Turns your material into polished slide decks with speaker notes. Exports as PPTX."
  - **Report Builder** (indigo accent, ReportIcon) — "Drafts structured academic reports and assignments. Exports as DOCX."
  - **Study Assistant** (sky accent, GraduationCapIcon) — "Explains concepts, builds quizzes and flashcards, creates study guides from your notes."
  - **Research Assistant** (coral accent, WebResearchIcon) — "Finds current sources on the web and returns cited summaries you can use."
- Each card links to `/studio`
- "Most popular" badge on PPT Builder (larger card, spans 2 cols on desktop)
- Uses existing `SectionHeading`, `Reveal`, `Icons`

#### 1B. `WorkspacePreview.tsx` (NEW, replaces ProductDemo)
- Section heading: eyebrow "Your workspace" / title "One home for all your agents"
- Static visual mock (no animation, no typing):
  - Left sidebar mock: agent list (Slide Smith 📊, Report Writer 📝, Research Pro 🔬) + nav items
  - Main area mock: welcome message + agent cards grid + recent files
  - File chips: PDF, DOCX, PPTX
- CTA below: "Open your free workspace" → `/studio`
- Uses `Reveal` for entrance
- Responsive: stacks vertically on mobile, side-by-side on desktop
- No "mock" or "simulated" disclaimers — it's a product preview, not a demo

#### 1C. Redesigned `HowItWorks.tsx`
- 4 steps (horizontal on desktop, vertical on mobile):
  1. **Describe your agent** — "Say what you need in plain English. Writedown designs the name, instructions, and skills."
  2. **Make it yours** — "Customize instructions, pick skills, set preferences. Everything is editable."
  3. **Give it tasks** — "Upload notes, ask questions, request decks or reports. Your agent handles the work."
  4. **Get finished work** — "Download PPTX decks, DOCX reports, and research with sources."
- Keep existing visual style (numbered circles, connecting line, chips)
- Each step links to `/studio`

#### 1D. Simplified `Pricing.tsx`
- Convert from two-column card+aside to single centered banner:
  - "Free while in beta" heading
  - "$0 — everything included" 
  - Inline feature list: "AI included · No API key · No credit card · Private workspace"
  - Single CTA: "Start free" → `/studio`
  - Small print: "Fair use applies. We may introduce paid plans after beta."
- Remove the "Why free?" aside and the "Already have an account?" secondary CTA

### Phase 2: Update Existing Components

#### 2A. `Hero.tsx` — Rewrite copy
- Eyebrow: "AI agent builder for students" (keep badge style, change text)
- Headline: "Build your own AI agents." (line 1) / "Handle any academic task." (line 2, lime accent)
- Subhead: "Describe what you need. Customize your agent. Give it tasks. Get finished PPTX decks, DOCX reports, and research — all in your private workspace."
- CTA: "Start free" → `/studio` + "See how it works" → `#how-it-works`
- Trust items: "No API key" / "No credit card" / "Private workspace" (keep)
- Product preview: Replace notes→outputs mock with a simple agent card mock:
  - Agent avatar (emoji) + name "Slide Smith" + tagline "Turns notes into polished decks"
  - Skill chips: PPTX, Speaker Notes
  - "Active" status indicator
  - Small chat bubble: "Make a 10-slide deck on DBMS normalization"
  - Output chip: "DBMS Normalization.pptx ✓"

#### 2B. `SiteHeader.tsx` — Update nav links
- Change NAV_LINKS to: `Skills` (#skills), `How it works` (#how-it-works), `Templates` (#templates), `Pricing` (#pricing), `FAQ` (#faq)
- Remove "Features" link (no longer a section)
- Keep all existing behavior (scroll, mobile menu, focus trap)

#### 2C. `Templates.tsx` — Minor update
- Keep 4 templates but ensure they map to the 4 skills:
  - Slide Smith → PPT Builder
  - Report Writer → Report Builder
  - Study Coach → Study Assistant
  - Research Assistant → Research Assistant
- Add skill label badge to each card (e.g., "PPT Builder" badge)
- Keep filter functionality

#### 2D. `FAQ.tsx` — Trim to 6 items
- Keep: free, key, uploads, output, agents, private
- Remove: phone (obvious from responsive design), catch (redundant with free)
- Update `faq.ts` accordingly

#### 2E. `FinalCTA.tsx` — Update copy
- Headline: "Your next assignment, handled."
- Subhead: "Build an agent, give it your material, and get finished work — slide decks, reports, and research with sources."
- Keep CTAs and trust line

#### 2F. `SiteFooter.tsx` — Remove emoji
- Remove 🎓 emoji from bottom row
- Replace with text-only or a small SVG icon
- Update Product column links: Skills, Templates, Pricing, FAQ (remove Features)
- Update Resources column: How it works, File support → Skills, Data export → Settings

### Phase 3: Landing Page Assembly

#### 3A. Update `(marketing)/page.tsx`
- New section order:
  1. Hero
  2. SkillsShowcase (NEW)
  3. HowItWorks (REDESIGNED)
  4. WorkspacePreview (NEW)
  5. Templates
  6. Pricing (SIMPLIFIED)
  7. FAQ
  8. FinalCTA
- Remove imports: FileStrip, ProductDemo, FeatureBento, Comparison, StickyBottomCTA
- Add imports: SkillsShowcase, WorkspacePreview
- Remove StickyBottomCTA render

#### 3B. Update `opengraph-image.tsx`
- Update headline text to match new positioning: "Build your own AI agents" / "for academic tasks"
- Update chips: "PPTX" / "DOCX" / "Research" (keep, still accurate)

### Phase 4: Cleanup

#### 4A. Delete unused components
- `src/components/landing/FileStrip.tsx`
- `src/components/landing/ProductDemo.tsx`
- `src/components/landing/FeatureBento.tsx`
- `src/components/landing/Comparison.tsx`
- `src/components/landing/StickyBottomCTA.tsx`

#### 4B. Keep (still used)
- `SectionHeading.tsx`, `Reveal.tsx`, `HorizontalReveal.tsx`, `MotionProvider.tsx`
- `SiteHeader.tsx`, `SiteFooter.tsx`, `Hero.tsx`, `HowItWorks.tsx`, `Templates.tsx`, `Pricing.tsx`, `FAQ.tsx`, `FinalCTA.tsx`

---

## 7. Potential Risks & Files to Modify

### Files to CREATE
| File | Purpose |
|---|---|
| `src/components/landing/SkillsShowcase.tsx` | Four skills showcase section |
| `src/components/landing/WorkspacePreview.tsx` | Static workspace visual mock |

### Files to MODIFY
| File | Changes |
|---|---|
| `src/components/landing/Hero.tsx` | Rewrite copy + replace product preview |
| `src/components/landing/HowItWorks.tsx` | 4 steps instead of 3, new copy |
| `src/components/landing/Pricing.tsx` | Simplify to single banner |
| `src/components/landing/Templates.tsx` | Add skill badges |
| `src/components/landing/SiteHeader.tsx` | Update nav links |
| `src/components/landing/SiteFooter.tsx` | Remove emoji, update links |
| `src/components/landing/FinalCTA.tsx` | Update copy |
| `src/app/(marketing)/page.tsx` | New section order, remove old imports |
| `src/app/(marketing)/opengraph-image.tsx` | Update headline |
| `src/lib/faq.ts` | Trim to 6 items |

### Files to DELETE
| File | Reason |
|---|---|
| `src/components/landing/FileStrip.tsx` | Folded into other sections |
| `src/components/landing/ProductDemo.tsx` | Replaced by WorkspacePreview |
| `src/components/landing/FeatureBento.tsx` | Content absorbed into SkillsShowcase |
| `src/components/landing/Comparison.tsx` | Cut — positioning speaks for itself |
| `src/components/landing/StickyBottomCTA.tsx` | Removed — FinalCTA sufficient |

### Risks
1. **SEO impact:** Removing sections with `id` anchors (features, comparison, demo) may break existing inbound links. Mitigation: the removed sections weren't linked from external sources (no evidence of backlinks); the new sections have their own anchors.
2. **Reduced motion:** All new components must respect `prefers-reduced-motion`. The `Reveal` component already handles this; new components should use it.
3. **Mobile responsiveness:** SkillsShowcase (2×2 grid) and WorkspacePreview (stacked) need careful breakpoint handling. Test at 375px, 768px, 1024px, 1440px.
4. **Bundle size:** Removing ProductDemo (Framer Motion + complex state) and Comparison reduces JS. Adding SkillsShowcase and WorkspacePreview (mostly static) is net negative for bundle size.
5. **Brand consistency:** New components must use existing design tokens (`night`, `accent-lime`, `accent-indigo`, `accent-coral`, `soft-white`, `night-muted`, `night-line`, `night-soft`). No new colors.
6. **Accessibility:** New components need proper heading hierarchy (h2 for section, h3 for cards), ARIA labels, and keyboard navigation. Follow existing patterns from FeatureBento/Templates.

### Validation
- Run `npm run lint` after all changes
- Run `npm run build` to verify no build errors
- Visual check: hero, skills, how-it-works, workspace, templates, pricing, FAQ, final CTA
- Mobile: 375px viewport — all sections stack, no horizontal scroll
- Reduced motion: all animations respect preference
- Keyboard: tab through all interactive elements
- Links: all CTAs point to `/studio`, nav anchors match section IDs