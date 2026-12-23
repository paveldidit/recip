# reciP – notes for AI sessions

**reciP** (always spelled exactly like this: lower-case `reci`, upper-case `P`; never apply
`text-transform` to it) is a private recipe PWA for two people (a couple). Offline-first,
synced through a *private* GitHub data repo, hosted on GitHub Pages. The owner does not
program – keep the German docs (`README.md`, `SETUP.md`) understandable for non-programmers.

## Working agreement

Permissions and rules the user set on 23.12.2026 (decision 284). The current state lives in `docs/status.md`.

- **Roles.** A *round chat* collects feedback, plans and coordinates one round, then ends. Each package is built in its
  own *package chat*. There are no permanent role chats. No context may get lost at a handover: decisions go into
  `docs/status.md` at once, with the reason. A new round chat reads this file and `docs/status.md` first, then says in
  five sentences what applies and what is open, and keeps `docs/status.md` current. Old chats are archived, not deleted.
- **Package chats never open a PR and never merge.** The round chat does that.
- **The user's yes to the round plan is also the go-ahead to start its packages and to take them over (PR and merge)**,
  without asking again, if **all** of this holds: check and e2e runs are green and there is no conflict with `main`;
  `/code-review` reports no open bug; the result matches the confirmed plan; nothing private is included; reverting the
  PR undoes the change completely.
- **Status-only changes.** The round chat may take over a PR without asking if it changes only `docs/status.md`, the
  test runs are green and nothing private is in it.
- **Still ask, each time,** for anything that touches stored data, sync, credentials, costs, deleting, new services or
  larger UI redesigns. Decide technical details yourself and report them.
- **Phone checks.** Everything is checked on the phone. A new round starts only when at most 20 checks are open; bugs
  found are fixed right away anyway. A check must be understandable without looking anything up. New checks go to the
  private check page; its results are read at the start of each round.
- **Rework.** After two failed attempts at the same thing, stop and name the cause, another way and what happens if it
  stays as it is. New wishes do not count as attempts.
- **Model.** Small, clear packages with Sonnet, everything else with Opus. Propose it in the round plan.
- **Review.** After two rounds in this way of working, evaluate whether it is better.

## Language rules

- **Everything technical is English:** code, identifiers, file/folder names (also in the data
  repo and `docs/`), JSON keys, enum values/ids (`vegetarian`, `hot`, `italian`), branch names,
  commit messages.
- **Only what people read is German:** UI texts and the *content* of the documentation.
- **Tone of German texts (UI and docs):** plain, factual, like a note between two people.
  No slogans, taglines or marketing phrases (e.g. "Eure Rezepte. Offline. Zu zweit."), no
  three-word staccato sentences, no exclamation marks for emphasis, no filler like "ganz einfach"
  or "in Sekunden". Say what something does, nothing more.
- UI texts live in `apps/web/src/i18n/de/*.ts` (aggregated in `i18n/de.ts`, used via `t.<section>.<key>`).
  No German strings inside components.

## Privacy & copyright (hard rules)

- This repo is **public**. Never commit recipe content (texts, steps, images) from third-party
  sites, real names, e-mail addresses, tokens, worker keys, the data repo URL or a KptnCook export.
- Test fixtures must be self-written or heavily shortened/rewritten examples.
- Recipe images live only in the private data repo. The only binary images here are app icons.
- `pnpm check:privacy` runs in CI and fails on tokens, e-mails, images outside `public/icons`.
- Check `git diff` for such things before every PR.

## Layout (pnpm monorepo)

```
packages/shared/        Shared by web + worker. No UI, no browser storage.
  config/brand.ts       ONLY place for name, colours, fonts, icon (design tokens)
  config/*.ts           cuisines, units, ingredient categories, diets, step utility phrases, measured-water foods (config, not code)
  data/ingredients.base.json  base ingredient catalog (self-written, de + en synonyms, densities)
  src/models/           data models (Recipe, ShoppingItem, ... ImportedRecipe)
  src/contracts/        interfaces: SyncAdapter, RecipeExtractor, FilterDefinition, AiService, ImageStore, Repository, Classifier, ImportProvider
  src/registry/         generic Registry<T>
  src/domain/           pure logic: parser, units, catalog matching, scaling, timers, classifiers,
                        leftovers ranking, shopping aggregation, dedupe, import pipeline, schema.org JSON-LD
                        mapping + AI-chat answers (domain/import), sync merge
apps/web/               Vite + React + TS + Tailwind v4 PWA
  src/app/              shell, router (hash routing), bottom nav, feature manifest type, bootstrap
  src/features/<name>/  feature modules; each has manifest.ts; registered in features/index.ts
  src/features/<name>/lib/  pure form logic with unit tests (e.g. recipes/lib/recipe-form.ts, import/lib/screenshot-form.ts)
  src/ui/               design-system components (Button, Chip, Sheet, RecipeImage, ...)
  src/services/         hooks + actions used by the UI (the only thing UI may import besides ui/, i18n/, domain/)
  src/services/import-lib/  exception: pure import logic used only by the app, browser-free (not in packages/shared, see DECISIONS 209)
  src/repositories/     DexieRepository per synced collection
  src/data/             Dexie db, collection registry (collections.ts), local settings (kv), device clock
  src/adapters/         sync (GitHub, mock, local-only), images, import (worker client), ai
  src/domain/           app-side registries: filters/, sorts/ (labels from i18n)
  src/i18n/             German texts
apps/worker/            Cloudflare Worker: POST /import, GET /image, /ai/* (Claude; active only with secret AI_API_KEY)
  src/extractors/       RecipeExtractor implementations + registry
docs/                   status.md (current state, read first), ARCHITECTURE.md, DECISIONS.md, extending/*.md (German content)
```

## Layering (enforced by ESLint where possible)

UI (`features/`, `ui/`) → `services/` → `repositories/` → `data/` (Dexie) ; `adapters/` behind services.
UI never imports Dexie, `data/db`, `repositories/` or `adapters/`. Pure logic goes to
`packages/shared/src/domain` (testable without browser).

## Extension points (registries)

| What | Where | Guide |
|---|---|---|
| Feature module (route + nav + settings section) | `apps/web/src/features/index.ts` | `docs/extending/new-feature.md` |
| Filter | `apps/web/src/domain/filters/index.ts` | `docs/extending/new-filter.md` |
| Sort | `apps/web/src/domain/sorts/index.ts` | – |
| Synced collection | `apps/web/src/data/collections.ts` (+ bump `DB_VERSION`) | `docs/extending/new-collection.md` |
| Recipe source (worker) | `apps/worker/src/extractors/index.ts` | `docs/extending/new-recipe-source.md` |
| Import path (client) | `apps/web/src/features/import/providers.ts` | – |
| Classifier | `packages/shared/src/domain/classify/rules.ts` | – |
| AI feature | `apps/worker/src/routes/ai.ts` + `apps/web/src/services/ai.ts` | `docs/extending/enable-ai.md` |

## Data & sync rules

- Every synced record: `id`, `updatedAt` (hybrid clock, `nowStamp()`), `updatedBy` (deviceId), `deleted` tombstone.
- Records are independently mergeable – never store lists two devices could edit concurrently.
  Deterministic ids where useful: rating `${recipeId}:${profileId}`, favourite `= recipeId`,
  collection entry `${collectionId}:${recipeId}`.
- **Preserve unknown fields**: always copy records with spread (`{...prev, ...changes}`), never rebuild them field by field.
- Data repo files: `data/<collection>.json` = `{ schemaVersion, records }`, images `images/<recipeId>-<hash>.webp` (+ `-thumb`). Images are immutable.
- Writes go through repositories (stamp + outbox). Never write Dexie tables directly from features.

## Commands

```bash
pnpm install
pnpm dev              # web app on http://localhost:5173
pnpm dev:worker       # worker via wrangler dev (needs apps/worker/.dev.vars, see .dev.vars.example)
pnpm test             # vitest (shared, worker, web projects)
pnpm lint && pnpm typecheck && pnpm build
pnpm check            # all of the above
pnpm e2e              # Playwright (apps/web/e2e), builds + previews the app
pnpm check:privacy
pnpm icons            # regenerate PWA icons from brand.ts
```

Slash command `/runde` (`.claude/skills/runde/SKILL.md`, only on explicit call): starts or resumes a round chat.

Slash command `/whats-new` (`.claude/skills/whats-new/SKILL.md`): read-only German summary of what changed
in the app since a given time (merged PRs, DECISIONS, new phone checks).

Deploy: push/merge to `main` → GitHub Actions (`deploy-pages.yml`, `deploy-worker.yml`).

## Conventions

- TypeScript strict, `noUncheckedIndexedAccess`. No `any`.
- Colours/radii/fonts only via tokens (Tailwind classes `bg-surface`, `text-muted`, `bg-accent`, `rounded-card` …). No hex values in components.
- Icons: lucide-react (stroke icons), no emojis as icons. Touch targets ≥ 44 px. Every icon-only button has `aria-label`.
- AI buttons only behind `useAiCapability(...)`; tests never call a real model (fake model / mocked fetch).
- Small commits, English messages. After each milestone: lint, typecheck, tests, build green.
- Decisions go into `docs/DECISIONS.md` (decision, reason, alternatives).
- Every package with visible changes adds an entry at the top of `apps/web/src/i18n/de/changelog.ts` ("Neu in reciP",
  decision 268): German, short, two to five points, no technical terms, no PR/decision/check numbers, fixed bugs start
  with „Behoben:“. Never change the `id` of a published entry.
