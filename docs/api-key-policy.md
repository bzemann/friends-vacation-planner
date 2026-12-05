# Anthropic API key policy (binding, decided by Basil 2026-11-25)

## Keys and workspaces
- The app uses **only** API keys from **two dedicated Anthropic Console workspaces** for this project. It never uses Basil's personal claude.ai account, his Claude Code login, or any other key or workspace.

  | Workspace | Key | Spend limit | Where the key lives |
  |---|---|---|---|
  | `friends-vacation-planner` | `vacation-planner-prod` | about CHF 25 per month | only as a Supabase function secret (live website) |
  | `friends-vacation-planner-dev` | `vacation-planner-dev` | about CHF 5 per month | only in the gitignored `supabase/functions/.env` (local development) |

- The separate workspaces mean local testing can never use up the live budget, and either key can be revoked without affecting the other.
- The prod key is never used locally, and the dev key is never set in Supabase.

## Who sets the keys, and how
- Basil creates both keys himself and sets them himself:
  - **Prod:** in the Supabase dashboard (Edge Functions → Secrets). Not with `supabase secrets set` in the terminal, because the shell history would store the key in plain text.
  - **Dev:** by editing `supabase/functions/.env`.
- **Verification:** `npx supabase secrets list`, which shows names and digests only.
- **No agent ever asks for a key, sees it, prints it, logs it or writes it into a file, a commit, a PR or a GitHub secret.**

## Code rules
- Code reads the key only in the Edge Function, explicitly via `Deno.env.get("ANTHROPIC_API_KEY")`. There is no fallback to any other key or variable.
- If the key is missing, the function fails closed. It returns a clear error, or runs in mock mode if mock mode is configured, and never calls Claude.
- Every task that touches the agent must be checked against this policy by the Reviewer.

## Other secrets and public values
- Other local values go in `.env` and `supabase/functions/.env` (both gitignored); `.env.example` documents the variables.
- The browser only ever sees the Supabase URL and the publishable key (`sb_publishable_…`).

## Setup and timing
- The setup steps are in [DEPLOYMENT.md](DEPLOYMENT.md).
- The key is needed from task 14 onwards; until then everything runs on mock providers.
