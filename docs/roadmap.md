# Roadmap

Status: `[x]` done, `[ ]` open. Each task is one `/task` run.
- **Next:** the live setup following [DEPLOYMENT.md](DEPLOYMENT.md) (Supabase project, `db push`, Anthropic workspaces and keys, GitHub variables), then task 4.

## M1: Scaffolding, deployment, auth, groups
- [x] 1. Scaffold Next.js (App Router, TypeScript, Tailwind, static export, basePath through env), ESLint/Prettier/Vitest, `.env.example`, npm scripts. Confirm how `lib/` code is shared with the Deno functions.
- [x] 2. CI (`ci.yml`) and GitHub Pages deployment (`deploy.yml`); enable Pages through `gh`; first live deployment of a placeholder page.
- [x] 3. Supabase setup: CLI as devDependency, `supabase init`, base schema (profiles, trips, trip_members, invites, allowlist) with RLS, and `docs/DEPLOYMENT.md` including the manual checklist.
  - The checklist covers the Supabase project, secrets, and a step-by-step guide for the two Anthropic Console workspaces (prod and dev), their spend limits and keys, following the API key policy.
  - The Planner then walks Basil through it live (still open). Verify with `npx supabase secrets list`, which shows names only.
- [ ] 4. **Next.** Magic-link auth with an invite-only allowlist (sign-up checks the allowlist or a valid invite) and a login page.
- [ ] 5. Create trips, generate an invite link, join through `/join?token=…`, list my trips.

## M2: Availability and overlap engine
- [ ] 6. Overlap engine in `lib/availability` (intersection, min/max days, min participants, ranking) with thorough Vitest tests.
- [ ] 7. Availability calendar (mobile friendly, click and drag ranges), stored in the database; member profile (home city, budget, preferences).
- [ ] 8. Trip page: show the overlap windows (all members or N of M), with trip settings.

## M3: Agent with mock providers and result cards
- [ ] 9. Zod schemas in `lib/agent`; provider interfaces with mocks in `lib/providers`.
- [ ] 10. Edge Function `destination-agent`: auth/membership check, cache table, rate limits, mock mode end to end.
- [ ] 11. Result cards: cost per person from each member's own home city, and an "estimate" label with timestamp and sources.

## M4: Detail page
- [ ] 12. Destination detail page (`/destination?…`): travel, stay, food, activities, weather, booking links.

## M5: Real providers, caching, cost limits
- [ ] 13. Research spike: compare the providers and write `docs/PROVIDERS.md`; decision by Basil.
- [ ] 14. Claude agent with web search behind the provider interface (capped max_tokens and number of web searches, zod validation, prompt-injection guards).
- [ ] 15. Weather (Open-Meteo) and places (OSM) providers; further APIs depending on the outcome of task 13.
- [ ] 16. Cost control: usage table, global daily and monthly limits, cost display, cache invalidation.

## M6: Polish
- [ ] 17. Responsive design and accessibility pass; empty, loading and error states.
- [ ] 18. Playwright end-to-end tests of the main flow (mock mode) in CI.
