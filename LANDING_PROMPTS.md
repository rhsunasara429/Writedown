# Writedown Landing Page — Build Prompt Pack

Use these prompts in order. Each prompt is self-contained unless the shared context
below is needed for a new session.

## How to use

1. Start a build session in this repository.
2. Paste **Shared Context** once.
3. Send **Prompt 01**, then **Prompt 02**, and so on.
4. Wait for each step to be implemented and verified before sending the next prompt.
5. If you start a new session, paste **Shared Context** again first.
6. Do not skip **Prompt 12** (QA) or **Prompt 13** (deploy checklist).

---

## Shared Context

You are working on **Writedown**, an AI study studio for college students. The product
turns lecture notes into finished work using AI agents. This project is a Next.js app
deployed to Cloudflare Workers through OpenNext.

### Stack and constraints

- Next.js 16.4.6 App Router, React 19.3, TypeScript.
- Tailwind CSS 4.3.3 (CSS-first config in `src/app/globals.css`, `@theme inline`).
- Cloudflare Workers via `@opennextjs/cloudflare`; D1 database via Drizzle.
- Fonts already loaded in `src/app/layout.tsx`: Inter (`--font-inter`) and
  Space Grotesk (`--font-display`).
- The app supports light/dark mode through a `.dark` class and `studio-theme`
  localStorage key. The landing page must render dark regardless of that setting.
- Do not change backend API contracts, auth semantics, database schema, or AI runtime
  behavior unless a prompt explicitly asks.
- Do not add analytics, tracking, payment, CMS, or UI component libraries.
- Do not commit unless explicitly asked.

### Current routes

- `src/app/page.tsx` is currently the entire studio app shell (auth check, sidebar,
  dashboard, chat, files, settings). It is being moved to `/studio`.
- `src/app/layout.tsx` is the root layout with global metadata and the theme script.
- There is no marketing page, sitemap, robots file, or OG image yet.
- `src/components/AuthScreen.tsx` is the sign-up/sign-in screen.
- The app supports guest workspaces through an `x-device-id` header: a visitor gets a
  guest workspace automatically, and signup/login claims device agents. Keep this flow.

### Live product capabilities (safe to advertise)

- AI agents built from a plain-English description.
- Chat tutor / Q&A over uploaded material.
- Uploads: PDF, DOCX/DOC, TXT, MD.
- Export slide decks as PPTX with speaker notes.
- Export reports and assignments as DOCX.
- Web research with sources.
- A workspace with agents, chat history, and files.
- Data export as JSON; account deletion for signed-in users.
- AI included through the server key; optional personal Gemini key.
- Light/dark app theme.

### Do NOT claim these as live

- Interactive flashcards, quizzes, or study guides. They appear in UI types/suggestions
  but are not implemented in `src/lib/runtime.ts` and have no artifact UI.
- "Unlimited", specific generation counts, specific speed guarantees, or future features.
- User counts, revenue, ratings, testimonials, awards, or logos of schools/companies.
- Security claims stronger than the implementation (for example "never trains",
  "end-to-end encrypted", "never leaves your device").
- A paid plan or trial countdown. There is no billing system.

### Product decisions already made

- Landing page at `/`.
- Studio app moves to `/studio`.
- Auth screen moves to `/login` (with sign-up/sign-in toggle inside the same screen).
- Primary CTA opens `/studio` immediately as a guest: "Start free".
- Secondary CTAs: "See how it works", "Sign in".
- Visual direction: dark premium studio. Near-black backgrounds, lime and indigo
  accents, glass panels, subtle glow, fine grid/noise.
- Real 3D via Three.js + React Three Fiber + Framer Motion. Lazy-loaded.
- Trust approach: product proof plus a free plan. No fake social proof.
- Skip the purple robot mascot in `public/mascot.jpg`.

### Brand and design tokens

Existing palette in `src/app/globals.css`:

- Ink: `#101018`
- Paper: `#f7f6f2`
- Primary indigo: `#5b4bff` (dark: `#7c6dff`)
- Lime: `#d7f75b`
- Coral: `#ff7a59`
- Sky: `#bcd8ff`
- Success: `#0f9d6e`
- Danger: `#e5484d`

Logo: `src/components/Brand.tsx` (`LogoMark` is a dark rounded square with a lime "W"
and coral dot). Wordmark is lowercase `writedown` in Space Grotesk.

Add landing-only tokens (for example `night`, `night-soft`, `night-line`,
`accent-lime`, `accent-indigo`) without changing app colors. The landing must not
depend on `.dark` or the app theme toggle.

### Commands

```bash
npm run lint
npm run build
npm run dev
```

The existing `scripts/e2e.mjs` is older than the current guest flow; do not use it as
the only QA signal. Use Playwright screenshots for visual checks.

### Working rules

- Match the existing code style and file conventions.
- Prefer server components for static content and small client islands for animation.
- Keep the 3D scene isolated in client components and lazy-loaded.
- Respect `prefers-reduced-motion`.
- No fake content or unverifiable claims.
- After each prompt, report files changed, what was verified, and any remaining risk.
- Run `npm run lint` after code changes. Run `npm run build` after structural changes.
- Do not commit.

---

## Prompt 01 — Foundation: dependencies, routes, tokens

Set up the foundation for the new landing page. Do not build the full page yet.

### Tasks

1. Install animation and 3D dependencies compatible with React 19.3 and Next 16:
   - `framer-motion`
   - `three`
   - `@react-three/fiber`
   - `@react-three/drei`
   Verify peer dependencies. If there is a conflict, stop and report it instead of
   forcing installation. Do not add other libraries.
2. Add landing-only design tokens and utilities to `src/app/globals.css`:
   - near-black background (`#07080d` or similar), elevated surface, line color,
     muted text, lime, indigo, coral, and a soft white.
   - a scoped `.landing` wrapper that sets background, text color, and `color-scheme`.
   - a fine grid or dot texture utility, a glow utility, and landing keyframes
     (marquee, slow float, pulse). Keep existing app styles untouched.
3. Create a marketing route group `src/app/(marketing)/`:
   - `layout.tsx`: dark landing wrapper, no app theme toggle, no `.dark` dependency.
   - `page.tsx`: temporary minimal placeholder with the logo and a "Landing page
     coming next" note. No 3D yet.
4. Move the studio app:
   - Move `src/app/page.tsx` to `src/app/studio/page.tsx`.
   - Add `src/app/studio/layout.tsx` with `metadata` that sets a studio title and
     `robots: { index: false, follow: false }`. Keep it a server component.
   - Ensure internal imports resolve; the page keeps its current behavior.
5. Create the auth route:
   - `src/app/login/layout.tsx` with a login title and noindex metadata.
   - `src/app/login/page.tsx` (client) that renders `AuthScreen`, redirects to
     `/studio` after successful auth using `useRouter`, and includes a small
     "Back to Writedown" link to `/`.
   - If needed, add an optional prop to `AuthScreen` rather than duplicating styles.
6. Update the root `src/app/layout.tsx` metadata so the site title/description are
   marketing-focused for the product. Keep the theme bootstrap script.
7. Verify:
   - `/` shows the dark placeholder.
   - `/studio` still works as guest, signed-in, and no-auth fallback.
   - `/login` shows the auth screen and redirects to `/studio`.
   - `npm run lint` and `npm run build` pass.

### Do not

- Do not redesign the studio app.
- Do not change API routes or DB schema.
- Do not add fake claims or legal pages yet.
- Do not start the hero or 3D scene.

**Acceptance:** routes work, build passes, landing wrapper is dark regardless of theme.

---

## Prompt 02 — Landing shell: header, footer, navigation

Build the landing page shell around the sections that will come next.

### Tasks

1. Create `src/components/landing/` for landing components.
2. Create `SiteHeader.tsx` (client):
   - Sticky, translucent dark header with backdrop blur and a hairline bottom border.
   - Left: `Brand` wordmark with a link to `/`.
   - Center/right: anchor links: Features, How it works, Templates, Pricing, FAQ.
   - Right actions: "Sign in" link to `/login`; primary "Start free" button to `/studio`.
   - Mobile: accessible menu button with `aria-expanded`, slide-down panel, focus states,
     closes on link click and Escape.
   - Subtle scroll state: stronger background/border after scrolling.
3. Create `SiteFooter.tsx`:
   - Four columns: Product (Features, Templates, Pricing, FAQ), Studio (Open studio,
     Sign in), Resources (How it works, File support, Data export), Legal/Contact.
   - For contact, use an env-configurable mailto placeholder
     (`NEXT_PUBLIC_CONTACT_EMAIL`) and hide it if unset. Do not invent a real address.
   - Legal links should point to `/privacy` and `/terms` only if those pages exist.
     For now either hide them or render non-link text marked "coming soon".
   - Bottom row: copyright, "Built for students", small print.
   - No fake social logos. Only include socials if real URLs are provided.
4. Create `SectionHeading.tsx` for consistent eyebrow/title/description styling.
5. Compose the landing page in `src/app/(marketing)/page.tsx` with:
   - `<SiteHeader />`
   - a temporary hero placeholder section with enough height for scroll testing
   - `<SiteFooter />`
   - a "Skip to content" link and `id="main"` on the main landmark.
6. Add scroll padding so sticky-header anchor links land correctly.
7. Verify responsive behavior at 390px, 768px, and 1440px widths. Run lint/build.

### Do not

- Do not add the real hero, pricing, or 3D yet.
- Do not use external icon packs; reuse `src/components/Icons.tsx` and add minimal
  icons there if needed.

**Acceptance:** header/footer are production-quality, mobile menu is keyboard
accessible, anchor navigation works, no layout shift.

---

## Prompt 03 — 3D hero

Build the hero section and its real 3D centerpiece.

### Tasks

1. Hero copy (left column on desktop, centered on mobile):
   - Eyebrow: "AI study studio · free while in beta"
   - Headline: "Notes in. Ready-to-submit work out."
   - Supporting line: "Turn lecture notes and rough ideas into slide decks, reports,
     and researched answers with AI agents that finish the work — not just talk."
   - Primary CTA: "Start free" → `/studio`.
   - Secondary CTA: "See it in action" → scroll to `#demo`.
   - Trust row: "AI included", "No API key", "No credit card", "Private workspace".
   - Small line: "Built for college. Works with PDF, Word, text, and Markdown."
   - The hero text must be the LCP element. Do not block it on the 3D scene.
2. Create `HeroScene.tsx` as a client component, dynamically imported with
   `ssr: false` from a client hero component. Fixed aspect container to prevent layout
   shift. Include a static CSS/SVG fallback underneath.
3. 3D composition:
   - Central glowing AI orb: icosahedron or sphere with subtle vertex distortion,
     lime/indigo emissive rim, and a thin orbit ring or two.
   - Three orbiting artifact cards rendered as crisp 3D planes/slabs with
     canvas-generated textures: a slide deck card, a report card, and a research
     card. Text should be legible enough at a glance.
   - Particle field and a faint floor grid or starfield.
   - Slow idle rotation, gentle float, mouse parallax with smoothing.
   - Use simple lights; do not fetch remote HDR environments or remote textures.
   - Cap device pixel ratio (for example max 1.75) and pause the render loop when the
     scene is offscreen or the tab is hidden.
4. Motion:
   - Fade/slide in the hero text with Framer Motion.
   - Scroll-driven tilt or gentle camera offset using `useScroll`/`useTransform`.
   - Avoid jank and avoid heavy post-processing.
5. Accessibility and fallback:
   - Canvas is `aria-hidden`; all meaning is present in HTML text.
   - If WebGL is unavailable or the scene throws, show the CSS fallback.
   - With `prefers-reduced-motion`, render a static composition and disable the loop.
   - On small screens, reduce particle count and card motion; do not hide all content.
6. Add a subtle "scroll to explore" cue below the hero.
7. Verify: no console errors, no hydration mismatch, smooth behavior at 1440px and
   390px, no layout shift. Run lint/build.

### Do not

- Do not load Three.js in the initial server HTML or in the root layout.
- Do not use the robot mascot.
- Do not add fake product screenshots.

**Acceptance:** a real, animated 3D hero that degrades gracefully, keeps the headline
as LCP, and does not harm mobile usability.

---

## Prompt 04 — Interactive studio demo

Build an interactive product demo section that sells the workflow without calling the
API.

### Tasks

1. Create `ProductDemo.tsx` under `src/components/landing/`.
2. Use a two-column layout on desktop and stacked on mobile:
   - Left: three numbered steps with active states: "Describe your agent",
     "Give it your material", "Get finished files".
   - Right: a dark mock studio window with a chat area and artifact panel.
3. The mock demo should cycle through these tabs/states:
   - **Slides:** user prompt "Make a 10-slide deck on DBMS normalization from my notes";
     mock agent reply; a PPTX artifact card with slide count and "Ready to download".
   - **Report:** prompt for a one-page report; DOCX artifact card with sections.
   - **Research:** prompt for current sources; reply with 2-3 source chips and a
     summary.
4. Behavior:
   - Auto-advance every 5-7 seconds with a progress indicator.
   - Clicking a step or tab switches immediately and pauses auto-advance for a while.
   - Type the user prompt character-by-character, then reveal the reply and artifact
     with a small stagger.
   - Respect `prefers-reduced-motion`: no typing/auto-cycle, show complete states.
   - Do not use fake download links; artifact buttons can be non-interactive previews
     or open `/studio`.
5. Add a CTA under the demo: "Open the real studio — free" → `/studio`.
6. Use only real capabilities in the mock content. Keep the copy close to what the
   product actually does.
7. Verify keyboard access, tab semantics, reduced motion, and mobile layout.

### Do not

- Do not call the real chat API.
- Do not imply the demo is a live AI response.
- Do not show flashcard, quiz, or study-guide artifacts.

**Acceptance:** a convincing, accessible demo that makes the workflow obvious in under
10 seconds.

---

## Prompt 05 — Feature bento and file/output strip

Build the features section and a capabilities strip.

### Tasks

1. Create `FeatureBento.tsx`:
   - Bento grid with 6-7 cards, responsive from 1 column to 3 columns.
   - Cards:
     - Agent factory: "Describe it. It builds itself." Explain that Writedown designs
       the name, instructions, and skills from a plain-English request.
     - Notes in context: PDF, DOCX/DOC, TXT, MD uploads per agent.
     - Slide decks: PPTX export with speaker notes.
     - Reports and assignments: DOCX export with structured sections.
     - Web research: current sources instead of guesswork.
     - One workspace: agents, history, and files in one place.
     - AI included: no API key needed; optional personal Gemini key.
   - Each card: small icon, short label, headline, 1-2 line description, subtle hover
     glow/tilt and staggered reveal.
   - Make one card visually larger (agent factory or slides) to create hierarchy.
2. Add `FileStrip.tsx` or a marquee section:
   - "Bring the files you already use" with PDF, DOCX, TXT, MD chips.
   - "Leave with work you can submit" with PPTX and DOCX chips.
   - Use a slow marquee on desktop and a static wrapped list on mobile/reduced motion.
   - No school or company logos.
3. Add section anchor `id="features"`.
4. Verify responsive 1/2/3 column behavior, focus states, and reduced motion.

### Do not

- Do not claim unlimited usage or guaranteed grades.
- Do not add a card for features that are not live.

**Acceptance:** all cards are truthful, visually rich, and readable without animation.

---

## Prompt 06 — How it works and templates

Build the workflow and use-case sections.

### Tasks

1. Create `HowItWorks.tsx` with anchor `id="how-it-works"`:
   - Three steps with animated connectors:
     1. "Describe the agent you need" — plain English, no prompt engineering.
     2. "Upload your notes or start from a prompt" — PDF, Word, text, Markdown.
     3. "Download finished work" — PPTX decks and DOCX reports, plus research answers.
   - Use a sticky or scroll-reveal layout on desktop; simple stacked on mobile.
   - Include a small prompt example in step 1 and artifact chips in step 3.
2. Create `Templates.tsx` with anchor `id="templates"`:
   - Four cards using real templates/patterns from the app:
     - Slide Smith — lecture notes to decks.
     - Report Writer — assignments and write-ups.
     - Research Assistant — current sources and summaries.
     - Study Coach — explanations and exam prep.
   - Each card: emoji or icon from existing patterns, headline, description, sample
     prompt line, and "Try this in the studio" link to `/studio`.
   - Use a horizontal scroll or grid on mobile; avoid carousel complexity.
   - Hover/focus states must be visible.
3. Optional small tab filter ("Create", "Study", "Research") if it does not add
   complexity. If added, all items must remain reachable without hover.
4. Verify anchors, copy truthfulness, and responsive behavior.

### Do not

- Do not present quiz/flashcard generation as a live template.
- Do not use invented student quotes or school names.

**Acceptance:** a visitor understands the product in one scroll and can jump into the
studio from any use case.

---

## Prompt 07 — Comparison and free pricing

Build the "why this is different" and pricing sections.

### Tasks

1. Create `Comparison.tsx`:
   - Compare "Generic AI chat" vs "Writedown" in a factual table:
     - Blank chat vs a persistent study workspace.
     - Text replies vs downloadable PPTX/DOCX files.
     - Copy-paste prompts vs reusable agents.
     - No file context by default vs upload PDF/Word/text/Markdown.
     - Research answers vs research with sources.
     - Separate tools vs agents, history, and files in one place.
   - Do not name or disparage a specific competitor. No fake benchmark numbers.
   - Make the table responsive: real table on desktop, stacked comparison cards on
     mobile. Ensure screen-reader labels for each comparison.
2. Create `Pricing.tsx` with anchor `id="pricing"`:
   - One plan: "Free".
   - Price: "$0".
   - Subline: "Everything included while Writedown is in beta."
   - Feature list (truthful):
     - AI included, no API key required.
     - Build agents from plain English.
     - Upload PDF, Word, text, and Markdown.
     - Export PPTX decks and DOCX reports.
     - Web research with sources.
     - Private workspace with data export.
     - No credit card.
   - Fine print: "Free while in beta. Fair use applies so the studio stays fast for
     everyone." Do not invent numeric caps.
   - CTA: "Start free — open the studio" → `/studio`.
   - Secondary link: "Already have an account? Sign in" → `/login`.
3. Add a small "Why free?" note: built for students, AI included through the studio,
   and an optional personal Gemini key for power users. Keep it honest.
4. Verify table accessibility, mobile stacking, and pricing copy.

### Do not

- Do not add a fake "Pro" plan, fake discount, countdown, or crossed-out price.
- Do not claim unlimited usage.

**Acceptance:** the free offer feels premium and credible, not like a trial.

---

## Prompt 08 — FAQ, final CTA, and footer wiring

Finish the page content.

### Tasks

1. Create `FAQ.tsx` with anchor `id="faq"`:
   - 7-8 accordion items. Suggested questions:
     - Is Writedown really free?
     - Do I need an API key or credit card?
     - What can I upload?
     - What do I get back?
     - How are agents different from a chatbot?
     - Is my work private?
     - Does it work on my phone?
     - What is the catch / fair use?
   - Answers must be truthful and concise. Mention beta/fair use, AI included, file
     types, PPTX/DOCX exports, data export, and that uploaded material is processed by
     AI to produce the requested work.
   - Use accessible disclosure buttons (`aria-expanded`, `aria-controls`), keyboard
     support, and no layout jump.
2. Create `FinalCTA.tsx`:
   - Big, cinematic closing section with a lime/indigo glow, subtle 3D or CSS orb,
     and a short line: "Stop starting from a blank page."
   - Primary CTA: "Start free" → `/studio`.
   - Secondary: "Sign in" → `/login`.
   - Tiny trust line: "AI included · No API key · No credit card".
   - Respect reduced motion.
3. Wire the final page order in `src/app/(marketing)/page.tsx`:
   Header → Hero → file/output strip → demo → features → how it works → templates →
   comparison → pricing → FAQ → final CTA → footer.
4. Add a mobile sticky bottom CTA only if it does not cover content or interfere with
   the footer; it must be dismissible or hide on scroll up.
5. Verify all anchor links and CTAs. Run lint/build.

### Do not

- Do not invent legal claims in the FAQ.
- Do not add a newsletter form without a real backend; omit it for now.

**Acceptance:** complete narrative arc from hook to proof to free offer to CTA.

---

## Prompt 09 — Guest conversion and auth handoff

Make sure the instant-guest CTA does not become a dead end.

### Tasks

1. Add a small, dismissible guest banner in the studio for guest users:
   - Text: "You're working on this device only. Create a free account to keep your
     agents and files."
   - Action: "Save my studio" → `/login` with the sign-up tab selected.
   - Use existing `user.guest` from `PublicUser`.
   - Style it to match the app; place it where it does not cover chat or dashboard
     content, or integrate it into the dashboard/sidebar as a compact card.
   - Dismissal can be per session via sessionStorage. Do not permanently hide it from
     users who have not signed up unless they dismiss it intentionally.
2. Update `AuthScreen` to accept an initial mode (`signup` or `signin`) through a
   query parameter or prop, so `/login?mode=signup` opens the create-account tab.
   Keep the existing toggle working.
3. After signup/login, return to `/studio`. The server already claims device agents;
   keep that behavior.
4. Add a "Back to home" link on the login page if not already added.
5. Verify:
   - Guest creates work, clicks the banner, signs up, and the same agents appear.
   - Sign-in still works for existing users.
   - No duplicate sessions or broken redirects.
   - Lint/build pass.

### Do not

- Do not force account creation to use the studio.
- Do not change password rules or auth API behavior.

**Acceptance:** instant guest entry plus a clear, low-friction path to a permanent
account.

---

## Prompt 10 — Motion, mobile, reduced motion, accessibility polish

Tighten the whole landing page.

### Tasks

1. Motion pass:
   - Consistent easing and durations; no animation longer than necessary.
   - Staggered section reveals; hover lift on cards; magnetic or glow hover on primary
     CTAs; subtle parallax on decorative elements.
   - No scroll-jacking, no horizontal overflow, no animation on text that hurts
     readability.
   - Use Framer Motion's `useReducedMotion` and disable non-essential motion.
2. Responsive pass:
   - Test 360px, 390px, 768px, 1024px, 1440px, and a wide 1920px screen.
   - Fix heading wrapping, card heights, table stacking, demo layout, 3D scale, and
     sticky header overlap.
   - Ensure tap targets are at least 40px and the mobile menu traps/restores focus
     correctly.
3. Accessibility pass:
   - Semantic landmarks, one `h1`, logical heading order.
   - Skip link, visible focus rings, `aria` labels for icon-only buttons.
   - Accordion and tab semantics.
   - Color contrast for muted text on near-black.
   - Alt text only for meaningful images; decorative elements hidden.
   - Canvas and particle effects hidden from assistive tech.
4. Performance pass:
   - Lazy-load below-the-fold heavy components where practical.
   - Avoid layout shift: reserve dimensions for the hero scene and media.
   - Check that Three.js is not in the initial route JS for `/studio` or `/login`.
   - Confirm the landing still renders with JavaScript disabled for core copy and links
     as far as Next.js allows.
5. Add a `prefers-reduced-motion` visual check by emulating it in Playwright.
6. Report any remaining animation or accessibility compromises.

### Do not

- Do not add a smooth-scroll library.
- Do not hide content behind animation-only reveals with no static fallback.

**Acceptance:** polished, fast, accessible on mobile and desktop, and calm under
reduced motion.

---

## Prompt 11 — SEO, metadata, OG image, sitemap, JSON-LD

Make the landing page shareable and indexable.

### Tasks

1. Add marketing metadata:
   - Title: "Writedown — Your AI study studio"
   - Description focused on notes to decks, reports, and research.
   - Open Graph and Twitter metadata.
   - Canonical URL from `NEXT_PUBLIC_SITE_URL`; if unset, omit the canonical instead of
     guessing a domain.
2. Add `src/app/(marketing)/opengraph-image.tsx` (or a static equivalent) using
   `ImageResponse`:
   - 1200x630, near-black background, lime logo mark, headline, three artifact chips
     (PPTX, DOCX, Research), and the wordmark.
   - No remote fonts or images. Verify it builds with OpenNext.
3. Add `src/app/sitemap.ts` and `src/app/robots.ts`:
   - Include `/`, `/login` (or exclude login if preferred), and legal pages if present.
   - Disallow `/studio` and `/api`.
   - Use the env-based base URL.
4. Add JSON-LD in the landing page:
   - `SoftwareApplication` with name, applicationCategory "EducationalApplication",
     operatingSystem "Web", and offers with price "0" and priceCurrency "USD".
   - `FAQPage` generated from the same FAQ data.
   - No aggregateRating or fake reviews.
5. Ensure `/studio` and `/login` have noindex metadata.
6. Verify metadata output in the HTML and the OG route in the browser.

### Do not

- Do not hardcode an unowned domain.
- Do not add fake ratings, reviews, or organization details.

**Acceptance:** correct metadata, working OG image, sitemap/robots, valid JSON-LD, app
routes excluded from indexing.

---

## Prompt 12 — QA, build, screenshots, fixes

Verify the whole landing page end to end and fix what is broken.

### Tasks

1. Run:
   ```bash
   npm run lint
   npx tsc --noEmit
   npm run build
   ```
   Fix all errors introduced by this work. Do not suppress lint rules broadly.
2. Start the dev server and use Playwright to capture screenshots:
   - Desktop 1440x900: full page and hero.
   - Mobile 390x844: full page and hero.
   - Reduced-motion desktop: hero and demo.
   - Tablets 768x1024.
   Save screenshots to a temporary folder (not tracked) and inspect them.
3. Check:
   - No console errors, hydration warnings, or failed requests.
   - No horizontal scroll at 360px.
   - All nav links and CTAs work.
   - FAQ and mobile menu keyboard behavior.
   - 3D scene loads and pauses offscreen.
   - No text overlap or clipped headings.
   - `/studio` still works as guest; `/login` works.
4. Test a WebGL-disabled or blocked context to confirm the fallback.
5. Summarize files changed, fixes made, and any remaining risks. Do not commit.

### Do not

- Do not call the AI APIs during QA.
- Do not leave temporary screenshots or scripts in the repo.

**Acceptance:** a clean build, no console errors, and screenshots that look production
ready at desktop and mobile sizes.

---

## Prompt 13 — Deploy checklist

Prepare the landing page for Cloudflare deployment without deploying until told.

### Tasks

1. Confirm `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_CONTACT_EMAIL` usage and document
   them in `.env.example` if that file exists; otherwise add a short note in this
   prompt file's follow-up summary, not a new README.
2. Run `npm run build` and confirm the OpenNext output succeeds. If a local
   `npm run preview` is safe to run, verify the landing, `/login`, and `/studio`.
3. Check the Cloudflare Worker bundle does not accidentally include Three.js on
   server routes.
4. Provide a short deploy checklist:
   - Set `NEXT_PUBLIC_SITE_URL` in the Cloudflare environment.
   - Set `NEXT_PUBLIC_CONTACT_EMAIL` if a contact link is desired.
   - Ensure `GEMINI_API_KEY` is configured for "AI included".
   - Run migrations only if needed (no schema changes expected).
   - Deploy with the existing `npm run deploy`.
5. Do not deploy or commit unless explicitly instructed.

**Acceptance:** build passes and the deploy steps are clear and accurate.

---

## Optional Appendix — Asset prompts

Only use these if you later want generated imagery. The build does not depend on them.

### OG image direction

"Create a 1200x630 dark product OG image for Writedown, an AI study studio. Near-black
background, faint grid, lime and indigo glow. Center-left: bold white headline 'Notes
in. Ready-to-submit work out.' with a small lime badge 'AI study studio'. Right:
floating glass artifact cards labeled PPTX deck, DOCX report, and Research with a
subtle AI orb. Minimal, premium, no fake screenshots, no logos other than a lime W
mark. High contrast, lots of negative space."

### Ambient texture direction

"Create a seamless 1024x1024 near-black technical grid texture with tiny lime and
indigo particles, very low contrast, suitable as a subtle website background. No text,
no logos, no bright hotspots."
