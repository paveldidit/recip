# KptnCook support

## What was tried (2026-12-08, only public pages, no login, no private API)

- `https://www.kptncook.com/` is a marketing page (Webflow): no recipe data, no JSON-LD.
- Share links from the app look like `https://mobile.kptncook.com/r/<id>`, `https://mobile.kptncook.com/recipe/<name>/<id>`
  or the app-link domain `share.kptncook.com/…?recipe_uid=<id>`. Following redirects (curl) ends at
  `https://app.kptncook.com/<lang>/recipes/<slug>/<id>`, a single-page web app.
- From this sandbox `app.kptncook.com` and `share.kptncook.com` are not reachable (blocked by the network proxy), so the
  final recipe page could **not** be inspected here. Public community reports (issue trackers of recipe managers) say the
  web page shows only a teaser (title, image, a few partial steps) and that the full recipe requires the app.

## What is supported

- `src/extractors/kptncook.ts` (order 10) handles `*.kptncook.com`. It reads schema.org JSON-LD / Microdata from the
  page and accepts the result only if it contains **ingredients and steps**.
- Otherwise the worker answers `{ ok: false, error: 'unsupported-source', redirect: 'screenshot' }` and the app should
  offer the screenshot (OCR) import.
- Nothing else is done: no unofficial API, no login, no scraping of app endpoints.

## Open

Verify with a real share link from an unrestricted network. If the page embeds usable data in another form
(e.g. embedded JSON), extend `kptncook.ts` accordingly and add an invented fixture.
