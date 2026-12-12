# KptnCook support

Rules (docs/DECISIONS.md Nr. 131–134, docs/secrets-and-privacy.md): only the page a share link publicly
delivers is read, once, when a person imports that one recipe. No login, no app API, no paywall
workaround, no crawling, no bulk fetching. Private use only; imported recipes go to the private data repo.
Nothing from KptnCook is committed: fixtures are invented, URLs in tests are placeholders
(`…/r/invented-1`), `pnpm check:privacy` enforces it.

## What was tried (2026-12-08, only public pages, no login, no private API)

- `https://www.kptncook.com/` is a marketing page (Webflow): no recipe data, no JSON-LD.
- Share links from the app look like `https://mobile.kptncook.com/r/<id>`, `https://mobile.kptncook.com/recipe/<name>/<id>`
  or the app-link domain `share.kptncook.com/…?recipe_uid=<id>`. Following redirects (curl) ends at
  `https://app.kptncook.com/<lang>/recipes/<slug>/<id>`, a single-page web app.
- From the development sandbox `app.kptncook.com` and `share.kptncook.com` are not reachable (blocked by the
  network proxy), so the final recipe page could **not** be inspected. Public community reports say the web
  page shows only a teaser (title, image, a few partial steps) and that the full recipe requires the app.

## What is supported (2026-12-12)

- The app sends a **single** KptnCook link to the worker (URL import, share target). Bulk lists and the
  import queue keep KptnCook links out and only list them.
- `src/extractors/kptncook.ts` (order 10) handles `*.kptncook.com`:
  1. schema.org JSON-LD / Microdata,
  2. data the page embeds for itself (`src/lib/embedded-recipe.ts`: `__NEXT_DATA__`, `window.X = {…}`,
     `<script type="application/json">`, Next.js flight data). It looks for an object with title + ingredient
     list + step list under common field names; localized texts (`{ de, en }`) are supported.
  A result is accepted only with ingredients **and** steps.
- Otherwise the worker answers `{ ok: false, error: 'unsupported-source', redirect: 'screenshot' }` and the app
  offers the screenshot (OCR) import.
- A photo attached to a step object in the embedded data is passed on as `stepImages` (import contract of
  package B, DECISIONS Nr. 141). Schema.org `HowToStep.image` is handled by the JSON-LD path.

The field names in `embedded-recipe.ts` are **guesses**, tested against the invented fixture
`test/fixtures/kptncook-embedded.html`.

## Next step: get the real structure

1. On a phone with the app: Settings → Import-Dienst → "Aufbau einer Rezeptseite prüfen" (`#/settings/developer`),
   paste a share link, "Aufbau über den Link prüfen". The worker (`POST /inspect`) loads the page once and
   returns only names, kinds and counts, never values. Alternatively paste the page source (Ctrl+U).
2. Send the report to the developer.
3. Write an invented fixture with the same shape, adjust the key lists in `embedded-recipe.ts` (or write a
   dedicated mapping in `kptncook.ts`), test, `pnpm check:privacy`.

If the report shows that the share page carries no recipe data at all (teaser only, content loaded later by
the app), nothing more can be done within the rules: the screenshot import stays the way to go.
