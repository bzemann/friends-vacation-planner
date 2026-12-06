# Decisions

## Product decisions (2026-11-25)
- **Access:** invite-only (allowlist plus trip invite links).
- **Login:** Supabase magic link email.
- **Overlap rule:** default "all members", configurable per trip to "at least N of M".
- **Group and trip size:** 2 to 10 people; trip length 3 to 14 days by default, configurable per trip.
- **Budget:** a soft preference. Results over budget are flagged and ranked lower.
- **Currency:** CHF by default, configurable.
- **API budget:** ~~about CHF 25 per month~~ superseded 2026-12-05: with bring-your-own-key there is no central budget; each searching member pays their own provider costs.
- **Prices:** always labelled as estimates, with a timestamp and source links.

## Data sources (provisional; decided in roadmap task 13)
- **Flights:** Amadeus Self-Service shut down in July 2026. Candidates are Duffel, Travelpayouts and RapidAPI.
- **Trains:** LLM web search (Claude or OpenAI) plus deep links to SBB, DB and Trainline.
- **Accommodation:** Booking.com affiliate API, Hotellook, or LLM web search.
- **Places:** OpenStreetMap. **Weather:** Open-Meteo.

## Technical decisions

### 2026-11-25: Repository, hosting and workflow
- **Public GitHub repo.**
  - Reason: GitHub Pages is free for public repos. Secrets never live in the repo, and a secret check runs before pushes.
  - Alternative: a private repo, which needs GitHub Pro or Team for Pages.
- **Git flow `pr`, at most 3 executors.**
  - Reason: two people will work on the repo.
- **Frontend as a static export on GitHub Pages; everything with a server or a secret lives in Supabase.**
  - Reason: Pages can only serve static files.
- ~~**The LLM is called only from the Edge Function.**~~ Superseded on 2026-12-05 by bring-your-own-key (see below).

### 2026-11-25: Tooling (task 1)
- **TypeScript is pinned to `~6.0.3`, not 7.**
  - Reason: typescript-eslint only supports versions below 6.1.
- **ESLint 9.**
  - Reason: it's what `create-next-app` installs, and it works with `eslint-config-next` 16.
- **Tailwind v4 through the `@tailwindcss/turbopack` loader, without `postcss.config.mjs`.**
  - Reason: Next 16 builds with Turbopack and no longer generates a PostCSS config. A `next build --webpack` would not process Tailwind.
- **`agentRules: false` in `next.config.ts`.**
  - Reason: `CLAUDE.md` is the only agent instructions file, so Next must not generate an `AGENTS.md`. Approved by Basil.
- **Vitest 5 and `@types/node` 24.**
  - Reason: Vitest 3 pulled in known vulnerabilities.
- **No `start` script.**
  - Reason: a static export has no server.
- **Prettier ignores Markdown and `.claude/`.**
  - Reason: so the hook does not fail on docs or on the fixed `settings.json`.
- **`lib/` stays at the project root and is shared with Deno through relative imports.**
  - Verified in task 3. Fallback: `supabase/functions/_shared/` with a path alias.

### 2026-11-25: CI and deployment (task 2)
- **Node 24 LTS in `.nvmrc` for CI and deploy.**
  - Reason: Node 25 is not an LTS release.
- **Separate `ci.yml` and `deploy.yml`.**
  - Reason: checking and publishing are separate concerns. The deploy only runs tests and the build, because branch protection already requires `ci`.
- **Only the deploy job has `pages: write` and `id-token: write`.**
  - Reason: least privilege. Code from npm packages runs in the build job.
- **Branch protection on `main`:** PR required, check `ci` required, 0 approvals, enforced for admins.
  - Reason: a broken PR can't reach the live site, and nobody pushes to `main` by accident.

### 2026-11-27: Supabase (task 3)
- **Supabase region Zurich (`eu-central-2`).**
  - Reason: close to the users, and the data stays in Switzerland.
  - Alternative: Frankfurt.
- **The publishable key (`sb_publishable_…`) instead of the anon key.**
  - Reason: Supabase's successor key. It is just as public, and easier to rotate.
- ~~**The prod Anthropic key is set in the Supabase dashboard, not through the CLI.**~~ Superseded on 2026-12-05: there is no server-side LLM key any more.
  - Reason: the shell history would store the key in plain text. See [api-key-policy.md](api-key-policy.md).
- **Migrations are pushed by hand (`npx supabase db push`).**
  - Reason: a schema mistake in production is hard to undo, so it's done deliberately. An automated workflow may become a separate task later.
- **Closed-by-default privileges:** every table or RPC grants explicitly, including the global revoke of EXECUTE for PUBLIC on functions.
  - Reason: Supabase otherwise grants new objects to `anon` automatically.
- **No direct inserts into `trips` or `trip_members`;** creating and joining go through RPCs (task 5).
  - Reason: otherwise anyone could add themselves to a trip.
- **Owners may insert invites directly.**
  - Reason: an invite alone doesn't grant membership. Insert is limited to `trip_id` and `expires_at`, with at most 30 days of validity.
- **`revoked_at` is not one-way.**
  - Reason: only the trusted owner can change it, and un-revoking can be useful. A trigger isn't worth the complexity.
- **Exactly one owner per trip,** enforced by a partial unique index.

### 2026-12-05: Bring your own key (BYOK)
- **Decision:** every member who wants to run a destination search enters their own Anthropic (Claude) or OpenAI API key in the app.
  - The key stays only in their browser, and the browser calls `api.anthropic.com` or `api.openai.com` directly, with web search.
  - Validated results are stored in a Supabase cache table and shared with the trip. Any member can search.
  - There is no fallback key, and Basil holds no LLM secret.
  - Binding rules: [api-key-policy.md](api-key-policy.md).
- **Reason:**
  - Basil no longer pays for other people's searches and no longer guards a secret.
  - The app works with either provider.
  - The idea came from a friend of Basil's.
- **Verified before deciding** (official docs and a CORS preflight test):
  - Both APIs accept browser calls; Anthropic needs the header `anthropic-dangerous-direct-browser-access: true`.
  - Both offer web search with source URLs.
  - Anthropic organizations with zero data retention or a customer-managed encryption key block browser calls.
- **Alternatives rejected:**
  - Users' keys stored encrypted in Supabase: we would hold other people's keys.
  - Keys sent per request through an Edge Function: they would pass through our server.
  - Keeping Basil's key as a capped fallback: more code, a secret to guard, costs for Basil.
- **Accepted risks:**
  - The shared `bzemann.github.io` origin: every Pages site of the user can read browser storage. Mitigated by rules for those sites, and removed by a custom domain (roadmap task 19).
  - The cache is written by members' browsers, so the server cannot re-validate LLM output. Mitigated by RLS, database JSON checks, zod on read and plain-text rendering.
  - A CSP set through a `<meta>` tag is weaker than an HTTP header.
  - Browser extensions with page access.
- **Consequences:**
  - The adapters live in the browser-only `lib/llm/` and use plain `fetch`. `lib/agent/` holds only the zod schemas.
  - The `destination-agent` Edge Function and the global rate limits are dropped.
  - Basil's Anthropic workspaces are not needed.
  - `supabase/functions/.env.example` was deleted.
- **`PROJECT_BRIEF.md`** stays as the original brief. Its statements that the LLM is called only from a Supabase Edge Function, and about `ANTHROPIC_API_KEY` as a Supabase secret, are overridden by this decision.

### 2026-12-05: Authentication (task 4)
- **The sign-up gate is the Supabase "before user created" auth hook, not our own trigger on `auth.users`.**
  - Reason: it is the official mechanism, it covers every sign-up method (including email and password), and it returns a clean 403 to the client.
  - It lives in the `public` schema, as in the Supabase docs, so the dashboard reliably lists it. Only `supabase_auth_admin` may execute it.
- **The invite token is passed at sign-up as `user_metadata.invite_token`.** Verified locally to reach the hook. Task 5 should clear it when the invite is redeemed.
- **The login email contains a link and a 6-digit code.**
  - Reason: links from mail apps often open in another browser, where the PKCE exchange fails.
  - Opening the link uses up the code, so the UI says to use one or the other.
- **The email sender is the built-in one for now, with the app's own domain plus Resend before task 5.**
  - Reason: the built-in sender only reaches the Supabase team (about 2 per hour). Gmail with an app password was rejected because that password opens the whole mailbox. A sender without its own domain was rejected because it fails SPF, DKIM and DMARC and the emails land in spam.
  - The domain also serves roadmap task 19.
- **The session stays until sign-out** (supabase-js default; `localStorage`).
- **`@supabase/supabase-js` is pinned exactly** (2.120.0), like next and react.

### 2026-12-06: Friend groups (task 5)
- **"Trip" renamed to "group",** in the database (new migration; the old ones stay unchanged) and in the app.
  - Reason: Basil's concept is a lasting friend group that plans several trips over time, not a single trip.
  - Done while the production tables were empty.
- **Free dates are stored once per person** (task 7), used by all of that person's groups, and visible only to members of shared groups.
  - Reason: one calendar to maintain. Alternative: dates per group, which is more flexible but has to be kept in sync. Hiding single ranges from a group can come later.
- **Invite links are reusable** until they expire (14 days by default, at most 30) or are revoked. One link in the group chat is enough.
- **Joining needs an explicit click** after a preview (`get_invite_info`), never just opening the link. Reason: mail scanners and accidental clicks.
- **Removing a member revokes all active invite links of the group** (database trigger, so it also applies to direct API calls).
  - Reason: otherwise the removed person could rejoin with the same link. Basil chose this over a block list (more code) and over a mere hint.
- **Display name now, the rest of the profile in task 7.** Member lists need names, and emails are not readable by the app.
- **The email sender (own domain plus Resend) moves to task 19.** Friends only use the app once it is finished. Until then, invites are tested locally (alice and bob), and the live site is used by Basil alone.
