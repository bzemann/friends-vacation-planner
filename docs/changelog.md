# Changelog

Newest first.

- 2026-12-05: Live setup done.
  - Supabase project `mkujiwgkyajxywyfdfvm` in Zurich (`eu-central-2`); a first project landed in Ireland by mistake and was recreated before anything was pushed.
  - Base migration pushed with `db push --remote`; Basil added to the allowlist; GitHub variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` set.
  - `docs/DEPLOYMENT.md`: `--remote` for CLI 3.x, organization step, explicit region check, data access settings.
- 2026-12-05: Switched to bring-your-own-key (docs, policy, roadmap).
  - `docs/api-key-policy.md` rewritten as the BYOK policy: browser-only key storage, shared-origin rules, rendering of untrusted output, full CSP, privacy, error handling.
  - `docs/architecture.md`: browser LLM flow, `lib/llm/`, cache-first with insert-only history. The `destination-agent` Edge Function is dropped.
  - `docs/DEPLOYMENT.md`: the Anthropic workspaces section is replaced by "Getting your own API key". `supabase/functions/.env.example` deleted; root `.env.example` comment updated.
  - `docs/decisions.md` and `docs/roadmap.md` updated: tasks 9, 10, 11, 14, 16 and 17 reworded; new tasks 17b and 19.
  - Two review rounds. Fixed: the rendering rules, the full CSP and frame check, shared-origin wording for both storage modes, `created_by` enforcement, and others.
- 2026-12-05: Split CLAUDE.md into docs/.
  - Details moved to `docs/architecture.md`, `docs/api-key-policy.md`, `docs/decisions.md`, `docs/roadmap.md` and `docs/changelog.md`.
  - `CLAUDE.md` now holds the summary, workflow, rules, status, commands and a docs index.
- 2026-11-27: Task 3, Supabase setup.
  - Supabase CLI 3.4 (`config.jsonc`); base schema migration (allowlist, profiles, trips, trip_members, invites) with RLS, minimal grants, `private` helpers and closed-by-default privileges.
  - 58 pgTAP RLS tests, seed with example.com addresses only, `docs/DEPLOYMENT.md`, `.env.example` switched to the publishable key, `supabase/functions/.env.example`.
  - Probe confirmed that local `functions serve` can import `lib/`.
  - Two review rounds. Fixed: docs errors; about 28 more RLS tests; 30-day invite cap; one owner per trip; global function default privilege (new functions were callable by `anon`); a test that could never fail.
  - API key policy now says the prod key is set in the dashboard.
- 2026-11-25: Task 2, CI and GitHub Pages deployment.
  - Added `ci.yml` (job `ci`) and `deploy.yml` (build, then deploy), and `.nvmrc` = 24.
  - Pages enabled with "GitHub Actions" as the source; branch protection on `main`.
  - Reviewer finding fixed: Pages and OIDC permissions are now on the deploy job only.
  - `package-lock.json` regenerated with npm 11.19.1, because the first CI run failed on missing `@emnapi/*` entries. No versions changed.
- 2026-11-25: Task 1, Next.js scaffold.
  - Static export with base path from env (`normalizeBasePath`, 10 tests), Tailwind v4 through Turbopack, `agentRules: false`.
  - ESLint 9 with the shared-code import rules, Prettier (Markdown and `.claude/` ignored), Vitest 5, npm scripts, `.env.example`.
  - Reviewer findings fixed: complete Node built-in list, dynamic imports blocked, `vitest.config.mts`, repeated leading slashes collapsed.
- 2026-11-25: API key policy split into prod and dev: two workspaces, two keys, separate spend limits.
- 2026-11-25: Added the binding Anthropic API key policy (dedicated Console workspace key only; set by Basil himself; fail closed).
- 2026-11-25: Project setup.
  - Created: Git repo, `.gitignore`, `scripts/check.sh`, `.claude/settings.json`, `CLAUDE.md`.
  - Roadmap approved.
  - Decisions: public repo, `pr` flow, at most 3 executors, magic link, invite-only, API budget about CHF 25 per month.
