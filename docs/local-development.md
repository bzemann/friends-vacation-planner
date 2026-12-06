# Local development

**Requirements:**
- Node 24 LTS (see `.nvmrc`; Node 25 also works)
- npm 11.19 or newer
- Docker Desktop (running in the background for the local database)

**Initial setup:**

```bash
npm install
```

**Start the local database:**

```bash
npm run db:start
```

This starts Supabase in Docker and prints the local URL and publishable key. These are demo keys; they are public and safe to use locally.

**Reset the database** (rebuild from migrations and seed data):

```bash
npm run db:reset
```

**Run database tests** (RLS tests with pgTAP):

```bash
npm run db:test
```

**If `npm run db:start` fails pulling a `postgrest` image that does not exist:** the CLI reads the remote project's versions from the gitignored `supabase/.temp/` (written by `supabase link`). Move `supabase/.temp/rest-version` aside, start the stack, then put it back. Nothing tracked changes.

**After changing `supabase/config.jsonc`** (hooks, email templates, redirect URLs): restart the stack with `npm run db:stop` and then `npm run db:start`. A running stack keeps its old settings; for example, emails then use Supabase's default template without the code.

**Stop the local database:**

```bash
npm run db:stop
```

**Start the development server:**

```bash
npm run dev
```

The app opens at http://localhost:3000. Changes to files automatically reload.

**Build for production** (creates a static export in `out/`):

```bash
npm run build
```

To build exactly as it appears on GitHub Pages (with the base path), set the environment variable:

```bash
NEXT_PUBLIC_BASE_PATH=/friends-vacation-planner npm run build
```

**Run tests:**

```bash
npm test
```

Runs Vitest once on all `lib/**/*.test.ts` files. For continuous watch mode:

```bash
npm run test:watch
```

**Run all checks** (linting, type checking, formatting):

```bash
npm run check
```

This runs the same checks as the Claude Code post-edit hook (`scripts/check.sh`).

**Testing a search locally:** Use your own API key (see "Getting Your Own API Key" above) entered in the local app. Do not put any LLM key in a file in the repo or in `.env`.
