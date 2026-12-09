# reciP import worker

Cloudflare Worker that fetches recipe pages and turns them into the `ImportedRecipe` format
(`@recip/shared`). Stores nothing.

## Endpoints

| Route | Auth | Description |
|---|---|---|
| `GET /health` | no | `{ ok: true }` |
| `POST /import` `{ "url": "…" }` | `x-recip-key` | returns `ImportResponse` (`{ ok: true, recipe }` or `{ ok: false, error, message?, redirect? }`) |
| `GET /image?url=…` | `x-recip-key` | image bytes (only `image/*` except SVG, max 10 MB) |
| `/ai/*` | `x-recip-key` | Claude helpers, only with secret `AI_API_KEY` (otherwise `capabilities: []` / `501 ai-not-configured`); see `docs/extending/enable-ai.md` |

- Auth: header `x-recip-key` must equal the worker secret `RECIP_KEY` (constant-time compare). Secret missing → `503`.
- CORS: origins from `ALLOWED_ORIGINS` (comma separated) plus `http://localhost:*` / `127.0.0.1`.
- Rate limit: `RATE_LIMITER` binding (30 requests / 60 s per key + IP), in-memory fallback without binding.
- Safety (`src/lib/ssrf.ts`, `src/lib/safe-fetch.ts`): http(s) on ports 80/443 only; localhost, private, link-local,
  CGNAT, metadata, IPv6 local/mapped ranges and `.local`/`.internal` names are refused. Redirects are followed manually
  (max 5) and every hop is checked. Timeout 10 s, HTML max 5 MB. Workers cannot resolve DNS, so a public name that
  points to a private IP is only stopped by Cloudflare's own network rules.
- HTML parsing: `node-html-parser` (pure JS, small, runs in workerd and Node).

## Local development

```bash
cp apps/worker/.dev.vars.example apps/worker/.dev.vars   # RECIP_KEY=dev-key (git-ignored)
pnpm dev:worker                                          # http://localhost:8787
curl localhost:8787/health
curl -X POST localhost:8787/import -H 'x-recip-key: dev-key' -d '{"url":"https://example.org/recipe"}'
pnpm vitest run --project worker                         # tests (Node, mocked fetch, HTML fixtures)
pnpm --filter @recip/worker build                        # bundle check (wrangler deploy --dry-run)
```

Deployment: `.github/workflows/deploy-worker.yml` (secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `RECIP_KEY`).

## Adding an extractor

1. Create `src/extractors/<site>.ts` exporting a `RecipeExtractor` (`id`, `order < 100`, `matches(url)`, `extract(html, url)`).
   Reuse `extractFromJsonLd` / helpers from `src/lib/html.ts` and `src/lib/text.ts`; return `null` if the page has no recipe.
   Throw `ImportError('unsupported-source', msg, 'screenshot')` to send the app to the screenshot import.
2. Register it in `src/extractors/index.ts` (`extractors.register(...)`).
3. Add an invented HTML fixture in `test/fixtures/` and a test in `test/extractors.test.ts`. Never commit real recipe text.

Generic extractors run in this order: `json-ld` (100), `microdata` (110), `heuristic` (120).
The first result with ingredients **and** steps wins; otherwise the most complete partial result is returned with `warnings`.
