# Architecture

```
Browser (static Next.js export on GitHub Pages)
   │  only the public Supabase URL and publishable key
   ▼
Supabase
   ├─ Auth (magic link, invite-only allowlist)
   ├─ Postgres + Row Level Security (trips, members, availability, results cache, usage counters)
   └─ Edge Functions (Deno)
        └─ destination-agent ──► Anthropic API (key stored only as a Supabase secret)
              │                   └─ web search tool
              └─ providers (interfaces: Travel / Stay / Places / Weather; mock first)
```

## Frontend (`app/`)
- Next.js App Router, TypeScript, Tailwind, built as a static export (`output: "export"`) and served by GitHub Pages.
- No server features.
- Dynamic pages use query parameters, for example `/trip?id=…` and `/destination?trip=…&result=…`.
- `basePath` and `assetPrefix` come from `NEXT_PUBLIC_BASE_PATH` (`/friends-vacation-planner` on Pages, empty locally), cleaned up by `normalizeBasePath` in `lib/config/base-path.ts`.
- `next.config.ts` also sets:
  - `trailingSlash: true`: `/trip` → `trip/index.html`, which Pages finds reliably.
  - `images.unoptimized: true`: there is no image server.
  - The `@tailwindcss/turbopack` loader for Tailwind v4; there is no `postcss.config.mjs`. Next 16 builds with Turbopack by default, so a `next build --webpack` would not process Tailwind.
  - `agentRules: false`: stops `next dev` from generating an `AGENTS.md`. `CLAUDE.md` is the only agent instructions file.

## Shared logic (`lib/`)
- **`lib/availability/`:** the overlap engine as pure functions.
  - It intersects date ranges, applies min/max days and minimum participants, and ranks windows by length and number of participants.
  - It is fully tested with Vitest.
- **`lib/agent/`:** zod schemas and types for the agent output (the single source of truth). Every price has `estimate: true`, `retrievedAt` and `sourceUrls`.
- **`lib/providers/`:** Travel, Stay, Places and Weather interfaces, with mock implementations first.

### Rules for shared code
`lib/availability` and `lib/agent` are also imported by the Deno Edge Functions, through relative imports. Deployment uses `supabase functions deploy --use-api`, which supports files outside `supabase/`.
1. No Node built-ins, no React or Next, and no dynamic `import()`. ESLint enforces this: `no-restricted-imports` builds its list from Node's `builtinModules`, and `no-restricted-syntax` forbids dynamic imports.
2. Relative imports inside these folders include the `.ts` extension. Deno requires it, and `tsconfig.json` has `allowImportingTsExtensions`.
3. The only external package is `zod`, mapped to `npm:zod` in `supabase/functions/deno.json`. That file is created in task 9 or 10, with the first function that uses zod.

**Verified in task 3:** a probe function under local `supabase functions serve` (Docker) imported `../../../lib/config/base-path.ts` and returned `{"ok":true}`. So `lib/` stays at the project root, and no `_shared/` fallback is needed. Deployment with `--use-api` gets checked in task 10.

## Database (`supabase/`)
Supabase CLI 3.x; the config file is `supabase/config.jsonc`.
- `migrations/`: schema plus RLS.
- `tests/database/`: pgTAP RLS tests (`npm run db:test`).
- `seed.sql`: local test data, example.com addresses only.

### Tables
- **`allowlist`:** no access for `anon`/`authenticated` at all; maintained in the dashboard SQL editor.
- **`profiles`:** created by a trigger on `auth.users`. Readable by yourself and by people who share a trip with you. Only `display_name` is updatable, and only your own.
- **`trips`:** readable by members. Only the owner may update the settings columns or delete.
- **`trip_members`:** readable by members of the same trip. A member may leave (not the owner), and the owner may remove others. Exactly one owner per trip (partial unique index).
- **`invites`:** owner only.
  - Insert allows only `trip_id` and `expires_at`; the token and `created_by` are filled in automatically.
  - Update allows only `revoked_at`.
  - Valid for at most 30 days, 14 days by default.

### Security model
- **No direct inserts** into `trips` or `trip_members`. Creating a trip and joining one go through security definer RPCs in task 5.
- **Helpers:** `private.is_trip_member`, `private.is_trip_owner` and `private.shares_trip_with` are security definer with `search_path ''`. They live in the non-exposed schema `private`, which avoids recursive RLS.
- **Closed by default:** the migration revokes default privileges.
  - New tables and sequences in `public` get nothing for `anon`/`authenticated`.
  - New functions get no EXECUTE for PUBLIC, `anon` or `authenticated`, in any schema.
  - **Every new table or RPC must grant explicitly.** An RLS test guards this.
- **Policies** are always written with `(select auth.uid())`.
- Every new table needs RLS, minimal grants and pgTAP tests in the same task.

## Edge Function `destination-agent` (`supabase/functions/destination-agent/`)
This is the only place that calls the Anthropic API (see [api-key-policy.md](api-key-policy.md)). It runs in this order:
1. Checks the JWT and trip membership.
2. Returns the cached result if one exists (cache key: trip + window).
3. Enforces daily limits per trip, per user and a global limit.
4. Calls Claude with capped max_tokens and a capped number of web searches.
5. Validates the output with zod and caches it.

## CI and deployment (`.github/workflows/`)
- **Node version:** from `.nvmrc` (24 LTS).
- **`ci.yml`:** runs on PRs to `main` and manually. Its job, named `ci`, runs `npm ci`, lint, typecheck, format:check, test, and a build with the Pages base path. Read-only permissions.
- **`deploy.yml`:** runs on pushes to `main` and manually.
  - Job `build`: `configure-pages` supplies `base_path`, which becomes `NEXT_PUBLIC_BASE_PATH`; then test, build, and upload `out/`. Read-only permissions.
  - Job `deploy`: `deploy-pages`. Only this job has `pages: write` and `id-token: write`.
  - Concurrency group `pages`: a running deploy is never cancelled.
- **GitHub Pages:** source is "GitHub Actions". Live URL: https://bzemann.github.io/friends-vacation-planner/
- **Branch protection on `main`:**
  - A PR is required, and so is the status check `ci`.
  - 0 approvals; raise this to 1 when the collaborator joins.
  - Enforced for admins; no force pushes or deletion.
