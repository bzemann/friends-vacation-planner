# Architecture

```
Browser (static Next.js export on GitHub Pages)
   │  holds the user's own LLM key (browser storage only)
   ├──► Claude or OpenAI API, directly over HTTPS (with web search)
   │
   │  public Supabase URL and publishable key only
   ▼
Supabase
   ├─ Auth (magic link, invite-only allowlist)
   └─ Postgres + Row Level Security
        (groups, members, availability, results cache;
         group members read and insert cache rows)
```

## Frontend (`app/`)
- Next.js App Router, TypeScript, Tailwind, built as a static export (`output: "export"`) and served by GitHub Pages.
- No server features.
- Browser protection (CSP meta tag, frame check for the key input and search button) is described in [api-key-policy.md](api-key-policy.md).
- Dynamic pages use query parameters: `/group/?id=…`, `/join/?token=…`, later `/destination/?group=…&result=…`.
- `basePath` and `assetPrefix` come from `NEXT_PUBLIC_BASE_PATH` (`/friends-vacation-planner` on Pages, empty locally), cleaned up by `normalizeBasePath` in `lib/config/base-path.ts`.
- `next.config.ts` also sets:
  - `trailingSlash: true`: `/group` → `group/index.html`, which Pages finds reliably.
  - `images.unoptimized: true`: there is no image server.
  - The `@tailwindcss/turbopack` loader for Tailwind v4; there is no `postcss.config.mjs`. Next 16 builds with Turbopack by default, so a `next build --webpack` would not process Tailwind.
  - `agentRules: false`: stops `next dev` from generating an `AGENTS.md`. `CLAUDE.md` is the only agent instructions file.

## Shared logic (`lib/`)
- **`lib/availability/`:** the overlap engine as pure functions.
  - It intersects date ranges, applies min/max days and minimum participants, and ranks windows by length and number of participants.
  - It is fully tested with Vitest.
- **`lib/agent/`:** zod schemas and types for the agent output (the single source of truth). Only schemas and types live here, so the shared-code rules apply. Every price has `estimate: true`, `retrievedAt` and `sourceUrls`.
- **`lib/llm/`:** browser-only. The LLM interface plus the Anthropic and OpenAI adapters (mock first), both producing the `lib/agent/` output schema. They use plain `fetch` (no provider SDKs); Anthropic requests send `anthropic-dangerous-direct-browser-access: true`. Not subject to the Deno rules, but no Node built-ins.
- **`lib/providers/`:** Travel, Stay, Places and Weather interfaces, with mock implementations first. These are data interfaces, separate from the LLM adapters.

### Rules for shared code
`lib/availability` and `lib/agent` may also be imported by Deno Edge Functions, through relative imports. No Edge Function is planned for the LLM any more (see BYOK below); the Deno-compatible rules stay so that later server-side providers (for example flight APIs with keys) remain possible. Deployment uses `supabase functions deploy --use-api`, which supports files outside `supabase/`.
1. No Node built-ins, no React or Next, and no dynamic `import()`. ESLint enforces this: `no-restricted-imports` builds its list from Node's `builtinModules`, and `no-restricted-syntax` forbids dynamic imports.
2. Relative imports inside these folders include the `.ts` extension. Deno requires it, and `tsconfig.json` has `allowImportingTsExtensions`.
3. The only external package is `zod`, mapped to `npm:zod` in `supabase/functions/deno.json`. That file is created together with the first Edge Function that uses zod (none is planned at the moment).

**Verified in task 3:** a probe function under local `supabase functions serve` (Docker) imported `../../../lib/config/base-path.ts` and returned `{"ok":true}`. So `lib/` stays at the project root, and no `_shared/` fallback is needed. Deployment with `--use-api` gets checked with the first Edge Function, if one is added.

## Database (`supabase/`)
Supabase CLI 3.x; the config file is `supabase/config.jsonc`.
- `migrations/`: schema plus RLS.
- `tests/database/`: pgTAP RLS tests (`npm run db:test`).
- `seed.sql`: local test data, example.com addresses only.

### Tables
- **`allowlist`:** no access for `anon`/`authenticated` at all; maintained in the dashboard SQL editor.
- **`profiles`:** created by a trigger on `auth.users`. Readable by yourself and by people who share a group with you. Only `display_name` is updatable, and only your own.
- **`groups`:** a lasting friend group (renamed from `trips` in task 5; several trips over time). Readable by members. Only the owner may update the settings columns (`currency`, `min_days`, `max_days`, `min_participants`: defaults for its trip ideas) or delete.
- **`group_members`:** readable by members of the same group. A member may leave (not the owner), and the owner may remove others. Exactly one owner per group (partial unique index).
  - When the owner removes someone, the trigger `private.revoke_invites_on_member_removal` revokes all active invites of the group in the same transaction, so the removed person can't rejoin with an old link. Leaving on your own, or deleting the whole group, revokes nothing.
- **`invites`:** owner only.
  - Insert allows only `group_id` and `expires_at`; the token (48 hex characters) and `created_by` are filled in automatically.
  - Reusable by anyone with the link until it expires or is revoked.
  - Update allows only `revoked_at`.
  - Valid for at most 30 days, 14 days by default.

### Security model
- **No direct inserts** into `groups` or `group_members`. They go through security definer RPCs (EXECUTE only for `authenticated`; each refuses callers without `auth.uid()` with 28000):
  - `create_group(p_name) → uuid`: the group plus the caller as owner, in one transaction.
  - `join_group(p_token) → uuid`: a valid invite (exists, not revoked, not expired; row locked `for share`) adds the caller as member. Idempotent, and an owner stays owner. Otherwise it raises `invite_invalid`.
  - `get_invite_info(p_token)`: group id, name and expiry for the join preview; zero rows if invalid.
- **Helpers:** `private.is_group_member`, `private.is_group_owner` and `private.shares_group_with` are security definer with `search_path ''`. They live in the non-exposed schema `private`, which avoids recursive RLS.
- **Closed by default:** the migration revokes default privileges.
  - New tables and sequences in `public` get nothing for `anon`/`authenticated`.
  - New functions get no EXECUTE for PUBLIC, `anon` or `authenticated`, in any schema.
  - **Every new table or RPC must grant explicitly.** An RLS test guards this.
- **Policies** are always written with `(select auth.uid())`.
- Every new table needs RLS, minimal grants and pgTAP tests in the same task.

## LLM calls in the browser (BYOK)
Searches run in the user's browser with the user's own API key (see [api-key-policy.md](api-key-policy.md)). The flow:
1. The group page checks the cache for group + window and shows the existing result.
2. Running a new search is a separate explicit action ("Search again", with a cost estimate). The user clicks it.
3. The app reads the key from browser storage.
4. The adapter (Anthropic or OpenAI) calls the provider directly, with web search and capped searches and tokens.
5. The app validates the output with zod.
6. The app writes the validated result to the cache table. The key is never included.
7. All group members see the result.

Cache key: group + window. Cache semantics:
- Insert-only with history: members cannot update or delete rows (only the group owner may delete).
- The newest valid row per group + window is shown.
- `created_by` is forced to `auth.uid()`: the insert policy uses `with check (created_by = (select auth.uid()))` (pgTAP test in task 10).
- The JSON column has a size limit (for example 256 KB) and basic shape checks in the database.
- Rows are validated with zod on read.

### Known limitation
The cache is written by members' browsers, so the server cannot re-validate the LLM output. This is acceptable within a trusted group. Mitigations: RLS (members only), database JSON checks (task 10), zod validation on read, and the rendering rules in [api-key-policy.md](api-key-policy.md). Any member can add a newer row that replaces the displayed result; this is acceptable under the trusted-group assumption.

## Authentication (task 4)
- **Sign-up gate:** the Supabase "before user created" auth hook `public.before_user_created_hook(event jsonb)` runs before Auth creates any new user, for every method (magic link, OTP, password).
  - It allows the sign-up if the lowercased email is in `allowlist`, or if `user_metadata.invite_token` is a string matching an invite that is not revoked and not expired.
  - Otherwise it returns `{"error":{"http_code":403,"message":"Signup is invite-only."}}`. Malformed input gets the same 403.
  - Security definer with `search_path ''`. Only `supabase_auth_admin` may execute it, so it is not callable through the API.
  - Existing users are not affected and can always sign in.
  - Enabled locally in `supabase/config.jsonc`, and in production in the dashboard ([DEPLOYMENT.md](DEPLOYMENT.md)).
- **Browser flow** (static export, everything client-side):
  1. `/login/`: the email goes to `signInWithOtp` with `shouldCreateUser: true`, `emailRedirectTo` = origin + base path + `/auth/callback/`, and `data.invite_token` if `?invite=` holds a lowercase hex token.
  2. The email contains a link and a 6-digit code; use one or the other, because opening the link uses up the code.
  3. Link: `/auth/callback/` lets supabase-js do the PKCE exchange (`detectSessionInUrl`), awaits `getSession()`, then goes home. If it fails (for example another browser, so no PKCE verifier), it tells the user to request a new email and type the code.
  4. Code: `verifyOtp({ type: "email" })` on `/login/`.
- **Code:**
  - `lib/supabase/client.ts`: `getSupabase()` (browser-only singleton with PKCE; `null` if not configured) and `isSupabaseConfigured()`.
  - `components/auth/`: `AuthProvider` and `useAuth` (session, user, loading, configured), `RequireAuth` (redirects to `/login/`), `SignOutButton`.
  - `lib/auth/`: pure helpers with tests: email normalization and validation, the redirect URL, `mapAuthError(err, "send" | "verify")` returning our own messages only, and `isInviteToken`.
- **Session:** stored by supabase-js in `localStorage` (the shared-origin exposure in [api-key-policy.md](api-key-policy.md)). It stays until sign-out.
- **Email templates:** `supabase/templates/` (link plus code), configured locally. In production they are pasted in the dashboard once custom SMTP exists.

## Groups and invites (task 5)
- **Pages:**
  - `/`: "Your name" (`profiles.display_name`, prominent while empty), "My groups" (role badge), "New group".
  - `/group/?id=…`: members ("Unnamed member" without a name). The owner gets invite links (create with a copy button, list, revoke), remove member, delete group. Members get "Leave group". Dangerous actions use a two-step inline confirm.
  - `/join/?token=…`: preview through `get_invite_info`, joining only by clicking "Join group" (never on load), then `user_metadata.invite_token` is cleared and the app goes to the group page.
- **Invite flow when signed out:** `/join/` links to `/login/?invite=<token>`. After the code or the callback, `postLoginPath` in `lib/auth/redirect.ts` returns only `/` or `/join/?token=<lowercase hex>` (no open redirect).
- **Code:** `lib/groups/` (`api.ts` thin supabase-js wrappers, where 0 affected rows means `not_found`; `urls.ts`, `validation.ts`, `errors.ts` pure and tested), `components/groups/`.

## CI and deployment (`.github/workflows/`)
- **Node version:** from `.nvmrc` (24 LTS).
- **`ci.yml`:** runs on PRs to `main` and manually. Its job, named `ci`, runs `npm ci`, lint, typecheck, format:check, test, and a build with the Pages base path. Read-only permissions.
- **Build env:** both workflows pass `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the GitHub repository variables.
- **`deploy.yml`:** runs on pushes to `main` and manually.
  - Job `build`: `configure-pages` supplies `base_path`, which becomes `NEXT_PUBLIC_BASE_PATH`; then test, build, and upload `out/`. Read-only permissions.
  - Job `deploy`: `deploy-pages`. Only this job has `pages: write` and `id-token: write`.
  - Concurrency group `pages`: a running deploy is never cancelled.
- **GitHub Pages:** source is "GitHub Actions". Live URL: https://bzemann.github.io/friends-vacation-planner/
- **Branch protection on `main`:**
  - A PR is required, and so is the status check `ci`.
  - 0 approvals; raise this to 1 when the collaborator joins.
  - Enforced for admins; no force pushes or deletion.
