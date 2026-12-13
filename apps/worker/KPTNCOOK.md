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

## Structure of a real share page (checked 2026-12-12 with the structure tool)

Final page `app.kptncook.com/<lang>/recipes/<slug>/<uid>`, server-rendered with vike (no Next.js):

- one JSON-LD `Recipe`: `name`, `description`, `image` (URL), `inLanguage`, `author`/`publisher` (`Organization`),
  `prepTime`/`totalTime` (ISO), `recipeYield` (number as text), `url`, `recipeIngredient` (strings, 14 in the
  checked recipe), `recipeInstructions` (`HowToStep` with `text` and `image`, 3 in the checked recipe);
- `script#vike_pageContext` / `#vike_globalContext` (JSON): page title, language, route params – no recipe;
- the page asks to open or install the app.

So the JSON-LD path of `kptncook.ts` imports it, including step photos (`stepImages`). The invented fixture
`test/fixtures/kptncook-jsonld.html` has the same shape. The embedded-data path is not used for KptnCook.

**Result (checked by the users against the app, 2026-12-12):** the ingredient list on the share page is complete;
only the first steps are listed, the rest is only in the app. The mark concerns the steps only. `kptncook.ts` therefore adds the warning `partial-steps`; the app turns it into the
recipe issue `steps-incomplete` ("Schritte unvollständig"), and the users add the remaining steps in the
editor (DECISIONS Nr. 136).

**Link + screenshots (2026-12-13, DECISIONS Nr. 177–181):** on the link page the users can add screenshots of the
missing steps before saving (open by default for KptnCook links). The app loads the link without saving
(`fetchUrlRecipe`), reads the screenshots on the device and appends the new steps with
`mergeLinkAndScreenshotSteps` (`packages/shared/src/domain/import/merge-steps.ts`): link steps and their photos stay,
repeated steps are skipped by normalised text similarity. Then `partial-steps` is dropped and the recipe gets
`ocr-unchecked`. Nothing changes in the worker.

**Duplicates (2026-12-13, DECISIONS Nr. 196):** every share creates a new short link, so the app cannot recognise a recipe
by the link it gets. `kptncook.ts` returns the address of the loaded page without query and hash as `sourceUrl`
(`canonicalKptnCookUrl`), and the app compares the recipe id in it (`sourceKey` in `packages/shared/src/domain/recipes/dedupe.ts`).
