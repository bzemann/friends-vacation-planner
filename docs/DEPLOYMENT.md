# Deployment Guide

## Overview

This app runs on three services:

1. **Browser app**: a static Next.js export served by GitHub Pages at https://bzemann.github.io/friends-vacation-planner/
2. **Backend**: Supabase (database and authentication; Edge Functions only if a later server-side data provider needs them)
3. **LLM calls**: made directly from the browser to the provider each member chooses (Anthropic Claude or OpenAI ChatGPT), using that member's own API key. No LLM key is stored on the server.

| Value | Public or Secret | Where it lives |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | GitHub repository variable + local `.env` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | GitHub repository variable + local `.env` |
| Database password | Secret | Your password manager only |
| Supabase CLI access token | Secret | Stored locally by `supabase login` |
| User's own Claude/OpenAI API key | Secret (the user's) | Only in that user's browser; never in the repo, Supabase or any server |

**Rule:** Never paste any secret or API key into a chat with Claude or other agents, into a repository file, into Supabase, or into a GitHub secret/variable. Your own LLM key goes only into the app, in your browser.

---

## Create the Supabase Project

1. Go to https://supabase.com and log in with your account.
2. A new account has no organization yet: click **"New organization"** first (type Personal, plan Free), then **"New project"**.
3. Enter project name: **`friends-vacation-planner`**
4. Choose region: **Central EU (Zurich) / `eu-central-2`**. The menu may first suggest a general area such as "Europe"; open the full list and pick Zurich explicitly. The region cannot be changed later. Check it with `npx supabase projects list` (column region).
5. Generate a strong database password (20+ characters, mix of uppercase, lowercase, numbers, symbols). **Store it in your password manager immediately.** You will not see it again.
6. Data access: **Enable Data API** on, **Grant API access to new tables automatically** off (our migrations grant explicitly), **Enable RLS on new tables automatically** on.
7. Click **"Create new project"** and wait for the database to initialize (1–2 minutes).

**Where to find key values:**
- **Project ref** (e.g., `abc123def456`): Project Settings → General, also visible in the URL `https://supabase.com/project/[ref]/…`
- **Project URL** (e.g., `https://abc123def456.supabase.co`): Project Settings → Data API
- **Publishable key** (`sb_publishable_…`): Project Settings → API Keys

**Free plan note:** Projects pause automatically after about 1 week of inactivity. You can resume them anytime in the dashboard without losing data.

---

## Connect the CLI and Apply Migrations

From the project root directory:

```bash
npx supabase login
```

A browser window opens. Authenticate with your Supabase account. The CLI stores an access token locally (not in the repo).

```bash
npx supabase link --project-ref <project-ref>
```

Replace `<project-ref>` with your project ref (e.g., `abc123def456`). The CLI prompts you for the database password. Paste it from your password manager.

```bash
npx supabase db push --remote --dry-run   # shows what would be applied
npx supabase db push --remote
```

With Supabase CLI 3.x, `--remote` is required: without it, `db push` targets the local Docker database. When an agent runs it, the CLI also needs `--yes`, and the agent only adds that after Basil's explicit OK. This command applies all migrations in `supabase/migrations/` to the remote database. Migrations are pushed by hand on purpose; an automated migration workflow may be added later as its own roadmap task (not planned yet).

**Verify everything is in sync:**

```bash
npx supabase migration list --remote
```

Output should show local and remote migrations with matching checksums.

---

## Maintain the Allowlist

Only email addresses on the allowlist (or people with a valid group invite link) can sign up for the app.

To add an email:

1. Go to your Supabase project dashboard.
2. Click **"SQL Editor"** (left sidebar).
3. Click **"New query"**.
4. Paste this, replacing `<email>` and `<who>` with the actual values:

   ```sql
   insert into public.allowlist (email, note) values (lower('<email>'), '<who>');
   ```

   Example:
   ```sql
   insert into public.allowlist (email, note) values (lower('alice@example.com'), 'Alice, group organizer');
   ```

5. Click **"Run"** (or Ctrl+Enter).

To remove an email:

```sql
delete from public.allowlist where email = lower('<email>');
```

**Note:** The allowlist table is not readable through the app itself; only the dashboard SQL editor (which runs as the `postgres` role and bypasses RLS) can access it.

---

## Getting Your Own API Key (for every member who wants to search)

The app does not pay for LLM calls. Every member who wants to run a destination search uses their own API key from Anthropic (Claude) or OpenAI (ChatGPT).

- A **ChatGPT Plus** or **Claude Pro** subscription does **not** work for this. You need an API key with billing set up on the provider's API platform (a separate account and billing).
- Only members who want to **run searches** need a key. Everyone can view results without one.

### Claude (Anthropic)

1. Go to https://console.anthropic.com and sign up (this is the API Console, separate from claude.ai).
2. Go to **Billing** and add credit (a small amount such as USD 10 is enough to start).
3. Set a monthly spend limit (menu names may vary; look for **Settings** → **Limits**).
4. Go to **API keys** → **Create key**.
5. **Copy the key straight into the app.** The provider shows it only once.

**Note:** If your organization uses zero data retention or a customer-managed encryption key, the browser requests are blocked. In that case, use another workspace or account, or use OpenAI instead.

### OpenAI (ChatGPT API)

1. Go to https://platform.openai.com and sign up (this is the API platform, separate from chatgpt.com).
2. Go to **Billing** and add credit.
3. Set a usage limit (under **Limits** in the billing or settings area).
4. Go to **API keys** → **Create new secret key**.
5. **Copy the key straight into the app.** The provider shows it only once.

### Rough cost

One destination search with a few web searches costs roughly **CHF 0.05–0.30**: a rough guess. Web search results count as input tokens, so larger models with several searches can cost more. This will be measured in roadmap tasks 14 and 16. The app shows an estimate before each search.

**Privacy:** a search sends group data (dates, members' home cities, budgets, preferences) to the provider under the searching member's own account, and that provider's data-retention terms apply.

### In the app (from roadmap task 10)

- By default the key is kept **for this browser tab's session only**. Browsers may restore it with "reopen closed tab", and "duplicate tab" copies it. On shared computers, always use **"Delete key"** when you finish.
- **"Remember on this device"** is optional. It stores the key in this browser. While the app runs on bzemann.github.io, every GitHub Pages site of the same GitHub user shares that address and can read this app's browser storage, in both modes. "Remember on this device" additionally keeps the key on disk. The app shows a warning until it has its own domain.
- **"Delete key"** removes the key from the browser.

**If a key is lost or leaked:** Keys are shown only once by the provider and cannot be retrieved. Go to the provider's **API keys** page, revoke the key, and create a new one. Then paste the new key into the app.

---

## Authentication (magic link and the sign-up gate, from task 4)

After a merge that adds the hook migration, apply it with `npx supabase db push --remote` (only with Basil's OK). Then, in the dashboard:

1. **Authentication → Hooks → "Before User Created":** enable it, type **Postgres**, function `public.before_user_created_hook`. Without this step, sign-up stays open on production.
2. **Authentication → URL Configuration:**
   - Site URL: `https://bzemann.github.io/friends-vacation-planner/`
   - Redirect URLs: add `https://bzemann.github.io/friends-vacation-planner/**`
3. **Check:** on the live site, sign in with your allowlisted email. An email that is not on the allowlist must get "This email isn't invited yet."

**Email sender:** Supabase's built-in sender only delivers to members of the Supabase organization's team, at about 2 emails per hour, and is meant for testing. That is enough for Basil alone. **In roadmap task 19** (when the app is finished and friends start using it; decided 2026-12-06): buy the app's own domain, set up Resend as custom SMTP (Authentication → Emails → SMTP), and paste the email template from `supabase/templates/magic_link.html` (link plus 6-digit code) into both the "Magic link" and "Confirm signup" templates. Until then, production emails contain the link only.

**Link or code:** opening the link uses up the code in the same email (also when a mail scanner opens it). The app tells users to use one or the other.

---

## GitHub Repository Variables

These are public values that will be used by the build (GitHub Actions) starting in roadmap task 4. They differ from secrets because both values are public by design and appear in the browser code.

From the project root:

```bash
gh variable set NEXT_PUBLIC_SUPABASE_URL --body "https://<project-ref>.supabase.co"
```

Replace `<project-ref>` with your Supabase project ref (e.g., `abc123def456`).

```bash
gh variable set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY --body "<sb_publishable_...>"
```

Replace `<sb_publishable_...>` with your publishable key from Project Settings → API Keys.

**Verify:**

```bash
gh variable list
```

Both variables should appear in the list.

---

## GitHub Pages and Deployment

The website is deployed automatically whenever you merge a pull request into the `main` branch.

**How it works:**
- The `.github/workflows/deploy.yml` workflow runs on every push to `main`.
- It builds the app with the GitHub Pages base path, uploads the static files, and deploys them to GitHub Pages.
- The live site is at https://bzemann.github.io/friends-vacation-planner/

**Watch a deployment:**

```bash
gh run watch
```

This command streams the latest workflow run. Press `q` to exit.

**Manual redeploy (if needed):**

```bash
gh workflow run deploy.yml
```

**Branch protection:**
The `main` branch requires the `ci` status check to pass before merging. This ensures tests, linting, and type checking all succeed.

**Troubleshooting deployments:**

If a deployment fails:

```bash
gh run view --log-failed
```

This shows the logs of the failed step. Common causes:
- **"Missing … from lock file":** The `package-lock.json` is out of sync. Regenerate it locally with `npm install` (requires npm 11.19 or newer; check with `npm -v`), then commit and push.
- **Other build errors:** Check the full log for details.

**If GitHub Pages is ever disabled:**
1. Go to your repository on GitHub.
2. Click **Settings** → **Pages** (left sidebar).
3. Under **Source**, choose **GitHub Actions**.

---

## Local Development

Moved to [local-development.md](local-development.md).

---

## Checklist Summary

**One-time manual steps:**

- [ ] Create Supabase project (`friends-vacation-planner`, region Central EU, store password in password manager)
- [ ] Run `npx supabase login` and authenticate in browser
- [ ] Run `npx supabase link --project-ref <project-ref>` and enter database password
- [ ] Run `npx supabase db push --remote` to apply migrations
- [ ] Verify: `npx supabase migration list --remote` shows local and remote in sync
- [ ] Add yourself to the allowlist via SQL Editor: `insert into public.allowlist (email, note) values (lower('<your-email>'), '<your-name>');`
- [ ] Set GitHub variable `NEXT_PUBLIC_SUPABASE_URL` with `gh variable set …`
- [ ] Set GitHub variable `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with `gh variable set …`
- [ ] Verify variables: `gh variable list`
- [ ] Enable the "Before User Created" hook (`public.before_user_created_hook`) and set the Site URL and Redirect URLs (see Authentication)
- [ ] Task 19: own domain, Resend as custom SMTP, email template with link and code

**Per member (only if you want to run searches):**

- [ ] Create an API key at console.anthropic.com (Claude) or platform.openai.com (ChatGPT), with billing and a spend limit
- [ ] Paste the key into the app in your own browser; never into a chat, a file, Supabase or GitHub

**After deployment:**

- [ ] Watch the first deployment: `gh run watch`
- [ ] Verify the live site at https://bzemann.github.io/friends-vacation-planner/

**Local development:**

- [ ] Install dependencies: `npm install`
- [ ] Start local database: `npm run db:start`
- [ ] (Optional) Run `npm run db:reset` to rebuild with seed data
- [ ] Start dev server: `npm run dev`
- [ ] Run checks: `npm run check`
