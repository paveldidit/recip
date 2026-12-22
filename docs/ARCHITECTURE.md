# Architektur

Dieses Dokument beschreibt den Aufbau von reciP für künftige Entwickler- bzw. KI-Sessions.
(Inhalt auf Deutsch, Code und Bezeichner englisch.)

## Überblick

```
┌──────────────── Handy (PWA, offline-first) ────────────────┐
│  UI (features/*, ui/)                                       │
│     │ nur über Hooks/Aktionen                               │
│  Services (services/*)  ── Domain-Logik (@recip/shared)     │
│     │                                                       │
│  Repositories (repositories/*)  → Dexie/IndexedDB (data/*)  │
│     │                                                       │
│  Adapter: Sync (GitHub) · Bilder · Import-Client · KI       │
└─────┼──────────────────────────┼────────────────────────────┘
      │ GitHub REST API (Token)  │ HTTPS + x-recip-key
      ▼                          ▼
 privates Daten-Repo        Cloudflare Worker (apps/worker)
 data/*.json, images/*      POST /import · GET /image · /ai/*
```

- **App:** `apps/web` – Vite, React, TypeScript, Tailwind v4, Dexie, vite-plugin-pwa. Hash-Routing (`#/…`), damit die App im Unterpfad von GitHub Pages und offline funktioniert.
- **Worker:** `apps/worker` – einziges serverseitiges Teil. Lädt fremde Rezeptseiten (CORS), extrahiert Rezepte und leitet Bilder durch. Optional ruft er für `/ai/*` Claude auf (nur mit Secret `AI_API_KEY`). Speichert nichts.
- **Gemeinsam:** `packages/shared` – Datenmodelle, Schnittstellen (Verträge), Registries, reine Logik und Konfiguration. Wird von App und Worker direkt als TypeScript importiert.

## Schichten (Abhängigkeiten nur von oben nach unten)

1. **UI** (`features/<name>/`, `ui/`): Seiten und Komponenten. Darf nur `services/`, `ui/`, `i18n/`, `domain/` und `@recip/shared` importieren – nie Dexie, `data/`, `repositories/` oder `adapters/` (ESLint-Regel).
2. **Services** (`services/`): React-Hooks (`useRecipeViews`, `useShoppingItems` …) und Aktionen (`saveRecipe`, `addToShopping` …). Live-Abfragen über `useLive` (Dexie liveQuery).
3. **Domain** (`packages/shared/src/domain`, `apps/web/src/domain`): reine Funktionen ohne Browser-Abhängigkeit – Zutaten-Parser, Einheiten, Katalog-Zuordnung, Portionen, Timer-Erkennung, Klassifizierer, Resteverwertung, Einkaufslisten-Zusammenfassung, Duplikaterkennung, Import-Pipeline, Sync-Merge; in der App die Filter- und Sortier-Registries. Ausnahme: Reine Import-Logik, die nur die App braucht, liegt browserfrei in `apps/web/src/services/import-lib` (Nr. 209). Die Formular-Logik einzelner Seiten liegt mit Tests in `features/<name>/lib` (z. B. `recipes/lib/recipe-form.ts`).
4. **Repositories** (`repositories/`): `DexieRepository<T>` pro Sammlung. Jede Schreiboperation setzt `updatedAt` (hybride Uhr) und `updatedBy` (Geräte-ID) und trägt die Änderung in die **Outbox** für den Sync ein.
5. **Adapter** (`adapters/`): `SyncAdapter` (GitHub, Mock, nur lokal), Bildverarbeitung + `ImageStore`, Worker-Client, `AiService`.

## Feature-Module

Jedes Feature liegt in `apps/web/src/features/<name>/` und exportiert ein `FeatureManifest`
(`app/feature.ts`): Routen, Navigationseinträge (`main` = untere Leiste, `more` = unter „Mehr“),
optionale Einstellungs-Sektion, benötigte Sammlungen. `features/index.ts` listet alle Manifeste;
Router (`app/App.tsx`) und Navigation (`app/nav.ts`, `app/BottomNav.tsx`) werden daraus erzeugt.
Die untere Leiste hat sechs Einträge: Rezepte, Plan, Zufall, Reste, Einkauf, Mehr. Ihre Maße sind in Pixeln, damit alle
sechs Wörter auch bei 200 % Schrift auf 360 px passen (Nr. 267).

**Wochenplan** (`features/meal-plan/`, Route `/plan?week=YYYY-MM-DD`, Nr. 264–266): Woche berechnen, Einträge nach Tag
und Mahlzeit ordnen und die Einkaufszeilen aus geplanten Rezepten bilden in `packages/shared/src/domain/recipes/meal-plan.ts`
(`weekStart`, `planByDay`, `shoppingFromPlan`); Schreiben und „Woche auf die Einkaufsliste“ in `services/meal-plan.ts`.
Das Blatt „In den Wochenplan“ (`features/meal-plan/AddToPlanSheet.tsx`) nutzt auch die Rezeptseite unter „Weitere Aktionen“.
Wird ein Rezept gelöscht, gehen seine Planeinträge mit in „Zuletzt gelöscht“ und kommen mit ihm zurück.

## Registries (Plug-in-Punkte)

Alle nutzen `Registry<T>` aus `packages/shared/src/registry/registry.ts` (`register`, `list` sortiert nach `order`).

| Registry | Datei | Vertrag |
|---|---|---|
| Rezept-Extraktoren (Worker) | `apps/worker/src/extractors/index.ts` | `RecipeExtractor` |
| Import-Wege (App) | `apps/web/src/features/import/providers.ts` | `ImportProvider` |
| Filter | `apps/web/src/domain/filters/index.ts` | `FilterDefinition` |
| Sortierungen | `apps/web/src/domain/sorts/index.ts` | `SortDefinition` |
| Klassifizierer | `packages/shared/src/domain/classify/rules.ts` (`defaultClassifiers`) | `Classifier` |
| Sync-Sammlungen | `apps/web/src/data/collections.ts` | `CollectionDescriptor` |
| Features | `apps/web/src/features/index.ts` | `FeatureManifest` |
| Fehlende Angaben („Angaben ergänzen“) | `packages/shared/src/domain/recipes/gaps.ts` (`gapRegistry`) | `GapDefinition` |

Filterleiste, „Überrasch mich“ und „Was muss weg?“ lesen dieselben Filter und denselben Filterzustand (`services/filter-state.ts`).

## Datenmodell

Alle Typen: `packages/shared/src/models/`. Jeder synchronisierte Datensatz erweitert `SyncRecord`
(`id`, `updatedAt`, `updatedBy`, `deleted`).

| Sammlung | Datei im Daten-Repo | Inhalt / ID |
|---|---|---|
| `recipes` | `data/recipes.json` | `Recipe` (Zutaten als `RecipeIngredient[]` mit `raw`, `ingredientId`, Menge, Einheit …; Schritte als `string[]`, Fotos dazu in `stepImages`; `inbox: true` = unter „Neu importiert“; `gapsDismissed` = unter „Angaben ergänzen“ mit „Fehlt nichts“ abgehakte Lücken, Nr. 258) |
| `shopping` | `data/shopping.json` | `ShoppingItem`, ein Datensatz pro hinzugefügtem Eintrag; optional `storeId` (Laden, Nr. 244) |
| `stores` | `data/stores.json` | `Store` (Laden mit `name` und `order`), ein Datensatz je Laden, für die Reiter der Einkaufsliste (Nr. 244) |
| `favorites` | `data/favorites.json` | `Favorite`, ID = Rezept-ID |
| `ratings` | `data/ratings.json` | `Rating`, ID = `rezeptId:profilId` |
| `notes` | `data/notes.json` | `Note`, ein Datensatz pro Notiz |
| `cookLog` | `data/cookLog.json` | `CookLogEntry`, ein Datensatz pro Kochvorgang |
| `collections` | `data/collections.json` | `RecipeCollection` |
| `collectionEntries` | `data/collectionEntries.json` | `CollectionEntry`, ID = `sammlungId:rezeptId` |
| `ingredientsCustom` | `data/ingredientsCustom.json` | eigene Zutaten/Synonyme/Vorrats-Markierungen, ID = Zutat-ID |
| `settingsShared` | `data/settingsShared.json` | Profile (`profile:<id>`), Küchen-Anpassungen (`cuisine:<id>`), eigene Farbpaletten (`palette:<id>`, Nr. 273): `name`, `main`, optional `second`, `base`, `nav`, `lightMode`, dazu `order`; nie die abgeleiteten Farben |
| `mealPlan` | `data/mealPlan.json` | `MealPlanEntry`, ein Datensatz je geplantem Gericht (Wochenplan, Nr. 264): `date` (`YYYY-MM-DD`, Tag auf dem Handy), `slot` (`breakfast`, `lunch`, `dinner`), `recipeId` oder `text`, optional `servings`, `order` (Reihenfolge in der Mahlzeit) und `shoppingAddedAt` (schon auf die Einkaufsliste gesetzt, Nr. 266) |
| `pantry` | `data/pantry.json` | vorbereitet für den Vorratsschrank |

Bilder: `images/<rezeptId>-<hash>.webp` (max. 1200 px) und `images/<rezeptId>-<hash>-thumb.webp`
(ca. 400 px). Bilddateien sind unveränderlich – ein neues Bild bekommt einen neuen Namen, das alte wird gelöscht.
Fotos einzelner Schritte liegen genauso im Ordner `images/` und stehen im Rezept unter `stepImages`
(`{ step, key, image, imageThumb }`, ein Foto pro Schritt). `step` ist der Index in `steps`, `key` ein
kurzer Fingerabdruck des Schritt-Texts. Gelesen wird nur über `resolveStepImages()`; der Editor verschiebt die
Fotos mit, wenn Schritte umsortiert, eingefügt oder gelöscht werden (`packages/shared/src/domain/recipes/step-images.ts`,
`DECISIONS.md` Nr. 140–145). Schrittfotos werden nicht nach jedem Sync vorab geladen, sondern erst im Kochmodus
oder in der Rezeptansicht (außer mit „Alle Bilder offline“).

**Zutatenkatalog:** Basis-Katalog im Code (`packages/shared/data/ingredients.base.json`, de + en Synonyme, Dichten für Cup-Umrechnung) + eigene Ergänzungen (`ingredientsCustom`, gewinnen). `IngredientCatalog` vereint beides.
Eine Zutat kann „Einkaufen als“ (`buyAs`) haben: Zitronensaft und Zitronenschale werden als Zitrone gekauft, Eigelb und Eiweiß als Ei. Die Einkaufsliste rechnet das nur beim Anzeigen um (`buyAsRows` in `packages/shared/src/domain/recipes/buy-as.ts`, aufgerufen von `aggregateShopping` mit dem Katalog); die Datensätze behalten Zutat, Menge und Text. Schale wird als Bio-Frucht in einer eigenen Zeile direkt über den übrigen Früchten gezeigt. In `ingredientsCustom` schaltet `buyAs: false` eine Voreinstellung ab (Nr. 253).

**Nur lokal (nie synchronisiert):** `kv` (Geräte-ID, gewähltes Profil, Token, Worker-Schlüssel, UI-Einstellungen), `outbox`, `imageBlobs`, `imageQueue`, `importJobs`, `syncLog`, `profileImages` (Profilbilder, nur auf diesem Handy, Nr. 172), `importDrafts` (angefangene Imports per Link mit Screenshots und aus Screenshots, höchstens 7 Tage, Nr. 185).

## Sync

- **Ziel:** eventual consistency zwischen zwei Handys über das private Daten-Repo.
- **Dateiformat:** `{ "schemaVersion": n, "records": [...] }`, Datensätze nach `id` sortiert (stabile Diffs).
- **Merge pro Datensatz:** last-write-wins nach `updatedAt`; bei Gleichstand entscheidet `updatedBy` (Geräte-ID) – beide Geräte kommen zum selben Ergebnis. `updatedAt` stammt aus einer **hybriden Uhr**: nie kleiner als der größte bisher gesehene Zeitstempel (+1 ms), robust gegen nachgehende Handy-Uhren. Löschungen sind Tombstones (`deleted: true`) und werden nach 30 Tagen entfernt.
- **Unbekannte Felder bleiben erhalten** (Datensätze werden immer per Spread kopiert). Ist die entfernte `schemaVersion` neuer als die App, schreibt die App nicht und zeigt „Bitte App aktualisieren“.
- **Migrationen:** pro Sammlung `migrations[n]` (v n → n+1), laufen beim Laden automatisch.
- **Ablauf:** Ref des Branches mit ETag abfragen (304 = nichts Neues, kostet kein Rate-Limit) → geänderte Dateien laden → mergen → lokal speichern → nur geänderte Dateien in **einem** Commit zurückschreiben; bewegt sich der Branch zwischendurch (Konflikt), wird neu geladen, gemergt und erneut geschrieben.
- **Auslöser:** App-Start, Rückkehr in den Vordergrund, alle 60 s (wenn sichtbar und online), 2–3 s nach einer lokalen Änderung, Wiederkehr der Verbindung.
- **Bilder** laufen in einer eigenen, nachrangigen Warteschlange. Thumbnails werden nach dem Sync vorab geladen, große Bilder beim ersten Öffnen (danach dauerhaft im Cache).

## Import-Pipeline

Jeder Import-Weg (Link, Massen-Import, Screenshot/OCR, KI-Chat, manuell, Datei, KI) erzeugt ein
`ImportedRecipe` und läuft durch dieselbe Pipeline (`draftFromImported` in
`packages/shared/src/domain/recipes/pipeline.ts`):

Parser → metrische Umrechnung → Katalog-Zuordnung → Klassifizierung (Ernährung, Küche, warm/kalt, Mahlzeit) → Bild und Schrittfotos → Speichern unter „Neu importiert“ (`inbox: true`; vorher Prüfung auf ein schon fertiges Rezept gleichen Titels bzw. gleicher KptnCook-Rezept-ID, Nr. 196) → Prüfen (`/recipes/:id/edit?review=1`).

Schrittfotos kommen beim Link-Import als `ImportedRecipe.stepImages` (`{ step, url }`) vom Worker, beim
Screenshot-Import werden sie auf dem Gerät in den Screenshots gesucht und ausgeschnitten
(`services/screenshot-photos.ts`, `services/import-lib/photo-regions.ts`).

Der Worker probiert die Extraktoren in Registry-Reihenfolge: spezifische (z. B. KptnCook) → JSON-LD → Microdata → Heuristik.

Die Abbildung von schema.org-JSON auf `ImportedRecipe` liegt in `packages/shared/src/domain/import/recipe-jsonld.ts`
(Nr. 223). Der Worker ergänzt dort nur, was aus der Seite kommt (og:title, og:image, Quelle, Sprache). Der Import
„Aus KI-Chat einfügen“ nutzt dieselbe Abbildung auf dem Gerät: Die Antwort aus dem Chat wird ohne Import-Dienst
gelesen (`chat-recipe.ts` daneben, Rückfall ohne JSON in `services/import-lib/chat-answer.ts`).

## Design

Alle Farben, Radien und die Schrift kommen aus `packages/shared/config/brand.ts`. Beim Build werden
daraus CSS-Variablen (`--recip-*`, hell + dunkel) erzeugt und in `index.html` eingefügt;
Tailwind bildet sie in `apps/web/src/styles/index.css` als Klassen ab (`bg-surface`, `text-muted`,
`bg-accent` …). Manifest-Farben und App-Icon (`pnpm icons`) kommen ebenfalls aus `brand.ts`.

**Eigene Farbpaletten** (Nr. 271–274): Gespeichert und synchronisiert werden nur die ein bis vier gewählten Farben
(`services/palettes.ts`). `packages/shared/src/domain/palette/` leitet daraus die 18 Farben je Modus ab und verschiebt
die Helligkeit, bis alle Kontraste erreicht sind. Die Auswahl bleibt je Handy in `localStorage`: `recip.colorScheme` =
`custom:<id>`, `recip.customPalette` = fertige CSS, Balkenfarben und Manifest-Dateien. Das Boot-Skript setzt beides vor dem
ersten Zeichnen (`data-color-theme="custom"`); fehlt die Kopie, erscheint Wald, bis die Datenbank gelesen ist. Nach dem
Start beobachtet `watchChosenPalette` den Datensatz und erneuert Farben und Kopie bei einer Änderung. Ist er gelöscht,
bleibt die Kopie. Feste und eigene Schemata laufen durch dieselbe Funktion `schemeCss`. Die angebotenen Farbfelder stehen
in `packages/shared/config/palette-swatches.ts`.

## Später geplant (vorbereitet)

- **KI** über `/ai/*` im Worker (Schlüssel nur als Worker-Secret) und `AiService` in der App – siehe `docs/extending/enable-ai.md`.
- **Vorratsschrank** (`pantry`) fließt über `LeftoverInput.available` in die Resteverwertung ein.
- Weitere Filter, weitere Sync-Adapter.
