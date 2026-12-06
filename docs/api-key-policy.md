# LLM API key policy: bring your own key (binding, decided by Basil 2026-12-05)

This policy replaces the earlier two-workspace policy of 2026-11-25 (history in [decisions.md](decisions.md)).

## Model
- The app uses **bring your own key (BYOK)**. Everyone who wants to run a destination search brings their own API key:
  - Anthropic (Claude), from console.anthropic.com, or
  - OpenAI (ChatGPT), from platform.openai.com.
- It must be an **API key with billing on the provider's API platform**. A ChatGPT Plus or Claude Pro subscription does not work.
- **Any group member can run a search** with their own key. The result is stored in Supabase and shared with the whole group. Members without a key can still view results.
- There is **no fallback key**. Basil holds no LLM secret at all, and no key of his is ever used by the app.

## Where the key lives
- **Only in the user's browser.**
- Default: "this session only" (`sessionStorage`). It is kept only for this tab's session. Browsers may restore it with "reopen closed tab", and "duplicate tab" copies it. Use "Delete key" on shared computers.
- Opt-in: "Remember on this device" (`localStorage`). This only adds persistence on disk. The key is stored unencrypted on this device, and the UI says so.
- A "Delete key" button removes the key immediately.
- After entry, the key is never shown in full again. Only a masked form is shown, for example the last 4 characters.
- Input hygiene: the key field uses `type="password"`, `autocomplete="off"` and `spellcheck={false}`.

### Shared origin (while hosted on `bzemann.github.io`)
- Every GitHub Pages site of `bzemann` (currently `jga_gugu`) is inside the trust boundary in **both** storage modes. `sessionStorage` is per origin too: a same-origin page in the same tab, or a same-origin window or frame, can read it. `localStorage` only adds persistence.
- The Supabase auth session (stored by supabase-js in `localStorage`) has the same exposure.
- Rules while on the shared origin:
  - No other site on this origin may load third-party scripts.
  - No `bzemann.github.io` user-site repository and no service workers on the origin. A root service worker could intercept the provider request that carries the key.
- With a custom domain the shared-origin warning goes away. The softer note for "Remember on this device" stays (stored unencrypted on this device).
- Browser extensions with page access can read the key. This is an accepted residual risk.

## Never
- The key is never sent to Supabase or to any server other than the provider.
- It is never stored in the database.
- It is never logged (console, error reports). Provider error objects and request configs are never logged, SDK or debug logging is never enabled, and raw provider error bodies are never shown (OpenAI's 401 echoes a partially masked key). Errors are mapped to our own messages.
- It is never put into URLs, query strings, error messages, analytics or the shared result cache.
- It is never put into the prompt or model context, so prompt injection cannot make the model repeat it.
- Requests that carry the key go only to `https://api.anthropic.com` or `https://api.openai.com`.

## Rendering untrusted output
This is the main way a key could be stolen, so it is a priority. LLM output and cache content are untrusted.
- Rendered as plain text only: no `dangerouslySetInnerHTML`, no markdown-to-HTML.
- Every URL must pass a zod check (`z.string().url()` plus a protocol allowlist, `https:` only), and is checked again at render time.
- External links use `target="_blank" rel="noopener noreferrer"`.
- No images are loaded from LLM-supplied URLs.
- Cache rows are validated with zod on read, not only on write. Members can write directly through the Supabase API, bypassing the app.

## Limits per search
- Cap the web searches: `max_uses` for Claude. For OpenAI use the equivalent parameter if one exists (to be checked in roadmap task 14, for example `max_tool_calls`); otherwise a strict output-token cap plus a prompt instruction.
- Cap `max_tokens` (output tokens).
- Show an estimated cost before each search.
- One search is one explicit user click. No automatic or background calls.

## Browser protection
CSP is defense in depth. The real XSS protection is the rendering rules above.
- No third-party scripts: no analytics, CDNs or embeds.
- Content Security Policy:
  - `default-src 'self'`
  - `script-src 'self'` plus hashes. Next static export emits inline scripts; feasibility is checked in roadmap task 17 (security hardening). If only `'unsafe-inline'` works, that is recorded as a known weakness.
  - `style-src 'self'`: feasibility is checked together with `script-src`, because Next/Tailwind or next/font may emit inline styles. If `'unsafe-inline'` or hashes are needed for styles, that is recorded too.
  - `connect-src 'self' https://<project-ref>.supabase.co https://api.anthropic.com https://api.openai.com` (plus `wss://<project-ref>.supabase.co` only if Realtime is used)
  - `img-src 'self' data:`
  - `object-src 'none'`
  - `base-uri 'self'`
  - `form-action 'self'`
- On GitHub Pages the CSP is delivered through `<meta http-equiv="Content-Security-Policy">`, which must be the first element in `<head>`. This is weaker than an HTTP header. Real headers become possible later with a custom domain behind a proxy.
- `frame-ancestors`, `report-uri` and `sandbox` do not work in a meta tag, and Pages sends no `X-Frame-Options`. So the app refuses to show the key input and the search button when `window.top !== window.self` (frame check).
- Dependencies are kept minimal and reviewed.

## Error handling
Messages are clear and never echo the key.
- Anthropic 401 `authentication_error` starting with "CORS requests are not allowed for this Organization": the organization uses zero data retention or a customer-managed encryption key, which blocks browser requests. Hint: use a key from a workspace without these, or use OpenAI.
- Invalid key.
- Insufficient credit.
- Anthropic: web search disabled by the organization admin (400 error, verified).
- OpenAI equivalents (invalid key, no credit, web search unavailable): error shapes to confirm in task 14.

## Privacy
A search sends group data (dates, members' home cities, budgets, preferences) to the provider, under the searching member's account and that provider's data-retention terms. The UI says so before the first search.

## Development and tests
- No agent ever asks for a key, sees it, prints it, logs it or writes it anywhere.
- No agent, test or CI job ever uses a real key. Tests use mock adapters only.
- Agent-driven browsers (Playwright, browser automation tools) never run in a browser profile that holds a real key.
- If Basil tests with his own key locally, he enters it in the running app's UI like any user. It is never written to a file.

## Review rule
Every task that touches LLM calls, key handling, storage or CSP must be checked against this policy by the Reviewer.

## Other values
- The browser only gets the public Supabase URL and the publishable key (`sb_publishable_…`).
- Local values go in the gitignored `.env`; `.env.example` documents the variables.
