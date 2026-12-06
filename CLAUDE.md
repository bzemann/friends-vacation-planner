# Friends Vacation Planner

A web app for lasting friend groups: each friend enters the dates they are free (once per person). It finds the time windows when all of them (or at least N of M) are free, and an LLM agent (Claude or OpenAI, with the searching member's own API key, called directly from the browser) proposes cheap destinations for those windows. The results are cards showing the estimated cost per person from each member's own home city. Frontend: static Next.js export on GitHub Pages. Backend: Supabase (Postgres with RLS, Auth). Full brief: `PROJECT_BRIEF.md`.

## Workflow
- The Planner (Opus, `~/.claude/agents/planner.md`) plans, dispatches executors and does a first review.
- Executors (`~/.claude/agents/executor.md`) implement. Each runs on Sonnet or Haiku, chosen per executor with Basil's approval.
- The read-only Reviewer (`~/.claude/agents/reviewer.md`) reviews every task independently.
- A hook runs `scripts/check.sh` (Prettier, ESLint, tsc) after every edit.
- Basil has the final word on every plan and every model choice.
- Tasks run via `/task`. A task is only done when tests, lint and type check pass.

## Workflow settings
- Max executors: 3
- Git flow: pr
- GitHub: public
- Remote: https://github.com/bzemann/friends-vacation-planner

## Rules for every session
- **LLM API keys (bring your own key):** users' Claude or OpenAI keys stay only in their browser. The binding policy is in [docs/api-key-policy.md](docs/api-key-policy.md). Read it before touching LLM calls, key storage, rendering of LLM output or the CSP. No agent ever asks for a key, sees it, prints it, logs it or writes it anywhere.
- **Database:** every new table or RPC needs RLS, explicit minimal grants and pgTAP tests in the same task, because all default privileges are closed. Details: [docs/architecture.md](docs/architecture.md).
- **Shared code:** `lib/availability` and `lib/agent` may be imported by Deno, so no Node, React or Next imports, and relative imports use the `.ts` extension.
- **Public repo:** no secrets and no real email addresses in tracked files.

## Current status
- **Last finished:** task 5, friend groups (renamed from trips), invite links and joining (132 pgTAP and 44 Vitest tests).
- **Live:** Supabase project `mkujiwgkyajxywyfdfvm` in Zurich, the sign-up hook enabled, the URL configuration set. Basil can sign in on the live site. Friends only use the app from task 19 on (own domain plus Resend as SMTP).
- **Next:** after the merge, `db push --remote` for the two task 5 migrations (with Basil's OK). Then task 6 (overlap engine).
- **Open issues:**
  - The local Node 25 is not an LTS release: Vitest shows an EBADENGINE warning, which is harmless. CI uses Node 24 (`.nvmrc`).
  - Lockfiles need npm 11.19 or newer. Older versions leave out `@emnapi/*` entries, and then `npm ci` on CI fails.

## Setup and run
- `npm install`, then `npm run dev` (http://localhost:3000).
- `npm run build` (static export to `out/`). `NEXT_PUBLIC_BASE_PATH=/friends-vacation-planner npm run build` builds exactly as on Pages.
- Tests: `npm test` (Vitest), `npm run test:watch`.
- Checks: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run format`, and `npm run check` (same as the hook).
- Local Supabase (Docker Desktop must be running): `npm run db:start`, `npm run db:reset`, `npm run db:test`, `npm run db:stop`.
- Migrations: pushed by hand with `npx supabase db push --remote` after a merge, only with Basil's OK (without `--remote`, CLI 3.x targets the local database).
- Deploy: merging into `main` publishes automatically. Watch with `gh run watch`; redeploy with `gh workflow run deploy.yml`.

## Docs index
| File | Contents | Read when |
|---|---|---|
| [docs/architecture.md](docs/architecture.md) | Components, data flow, rules for shared code, database schema and RLS model, browser LLM flow and result cache, CI and deployment | Planning any task that touches code, the database or the workflows |
| [docs/api-key-policy.md](docs/api-key-policy.md) | Binding bring-your-own-key policy: browser-only key storage, shared-origin rules, rendering untrusted LLM output, CSP, privacy, error handling | Any work on LLM calls, key storage, rendering of LLM output, the CSP or secrets; Reviewer checks for these tasks |
| [docs/decisions.md](docs/decisions.md) | Product decisions and technical decisions with date, reason and alternatives (including version pins and data sources) | Before changing a convention, a version pin or a product rule; when a choice seems odd |
| [docs/roadmap.md](docs/roadmap.md) | Full task list with status | Choosing or planning the next task; wrap-up (tick the task off) |
| [docs/changelog.md](docs/changelog.md) | Dated entries, newest first | Wrap-up (add an entry); when you need history |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Manual setup: Supabase project, CLI, allowlist, getting your own API key (for members), GitHub variables, Pages, local development | Live setup steps, deployment problems, the allowlist, helping a member get an API key |
| [docs/local-development.md](docs/local-development.md) | Local Supabase stack, dev server, tests, CLI quirks | Setting up or debugging the local environment |
