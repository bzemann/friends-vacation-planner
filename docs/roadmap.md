# Roadmap

Status: `[x]` done, `[ ]` open. Each task is one `/task` run.
- **Next:** task 6 (overlap engine).

## M1: Scaffolding, deployment, auth, groups
- [x] 1. Scaffold Next.js (App Router, TypeScript, Tailwind, static export, basePath through env), ESLint/Prettier/Vitest, `.env.example`, npm scripts. Confirm how `lib/` code is shared with the Deno functions.
- [x] 2. CI (`ci.yml`) and GitHub Pages deployment (`deploy.yml`); enable Pages through `gh`; first live deployment of a placeholder page.
- [x] 3. Supabase setup: CLI as devDependency, `supabase init`, base schema (profiles, trips, trip_members, invites, allowlist; renamed to groups in task 5) with RLS, and `docs/DEPLOYMENT.md` including the manual checklist.
  - Live setup done on 2026-12-05 (project in Zurich, migration pushed, allowlist, GitHub variables). Since 2026-12-05 (bring-your-own-key) there are no Anthropic workspaces or server-side keys to set up.
- [x] 4. Magic-link auth with an invite-only allowlist (sign-up checks the allowlist or a valid invite) and a login page.
  - Live since 2026-12-06: migration pushed, hook enabled, URL configuration set, and Basil's login tested.
- [x] 5. Friend groups: rename trips to groups, create a group, invite link (reusable, revocable; revoked automatically when the owner removes someone), join through `/join/?token=…` (via `/login/?invite=…` if signed out), my groups, display name.

## M2: Availability and overlap engine
- [ ] 6. **Next.** Overlap engine in `lib/availability` (intersection, min/max days, min participants, ranking) with thorough Vitest tests.
- [ ] 7. Availability calendar (mobile friendly, click and drag ranges). Free dates are stored **once per person** and used by all their groups, visible only to members of shared groups (decided 2026-12-06). Member profile (home city, budget, preferences).
- [ ] 8. Group page: show the overlap windows (all members or N of M), with group settings.

## M3: Agent with mock providers and result cards
- [ ] 9. Zod schemas in `lib/agent` (URLs `https:` only), the LLM interface in `lib/llm` with mock Claude and OpenAI adapters, and data provider interfaces with mocks in `lib/providers`.
- [ ] 10. Key settings in the browser and the result cache.
  - Key settings: provider, key, "this session only" or "remember" with the shared-origin warning, delete, masked display, and the frame check.
  - Result cache table: RLS for members (insert-only with history, owner may delete), `created_by` enforced, JSON size and shape checks, pgTAP tests.
  - The cache-first search flow end to end with the mock adapters.
- [ ] 11. Result cards: cost per person from each member's own home city, and an "estimate" label with timestamp and sources. Plain-text rendering, and safe `https:` links only.

## M4: Detail page
- [ ] 12. Destination detail page (`/destination?…`): travel, stay, food, activities, weather, booking links.

## M5: Real providers, caching, cost limits
- [ ] 13. Research spike: compare the providers and write `docs/PROVIDERS.md`; decision by Basil.
- [ ] 14. Real Claude and OpenAI adapters (plain `fetch`) with web search.
  - Caps: `max_uses` for Claude; check the OpenAI search cap.
  - Also: `max_tokens`, zod validation, prompt-injection guards, the privacy notice, and error mapping (including the Anthropic CORS 401). No real keys in tests.
- [ ] 15. Weather (Open-Meteo) and places (OSM) providers; further APIs depending on the outcome of task 13.
- [ ] 16. Cost estimate shown before each search, measured costs per provider and model, and cache invalidation ("Search again").

## M6: Polish
- [ ] 17. Security hardening: a CSP `<meta>` tag as the first element in `<head>` (check whether `script-src`/`style-src` work without `'unsafe-inline'`), no third-party scripts, a dependency review.
- [ ] 17b. Responsive design and accessibility pass; empty, loading and error states.
- [ ] 18. Playwright end-to-end tests of the main flow (mock mode) in CI.

## M7: Own domain
- [ ] 19. Custom domain for the app (own origin), plus Resend as custom SMTP with the email template with the code (friends start using the app here). Lift the shared-origin warning for "remember on this device", and consider real security headers through a proxy.
