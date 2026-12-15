# Neue Rezeptquelle hinzufügen

Eine Rezeptquelle ist ein **Extraktor** im Cloudflare Worker. Viele Seiten brauchen keinen eigenen
Extraktor, weil sie schema.org-JSON-LD liefern – dann greift der generische `json-ld`-Extraktor.
Einen eigenen Extraktor brauchst du nur, wenn eine Seite die Daten anders einbettet.

## Schritte

1. **Datei anlegen:** `apps/worker/src/extractors/<quelle>.ts` (englischer Name, z. B. `example-site.ts`):

   ```ts
   import type { RecipeExtractor } from '@recip/shared';

   export const exampleSiteExtractor: RecipeExtractor = {
     id: 'example-site',
     name: 'Example Site',
     order: 50, // spezifische Extraktoren < 100, generische ≥ 100
     matches: (url) => url.hostname.endsWith('example.com'),
     async extract(html, url) {
       // Daten aus dem HTML lesen und ein ImportedRecipe zurückgeben – oder null,
       // dann probiert der Worker die generischen Extraktoren.
       return null;
     },
   };
   ```

   Das Ergebnis ist ein `ImportedRecipe` (`packages/shared/src/models/imported-recipe.ts`):
   Titel, Zutatenzeilen (roh, unverändert), Schritte, Portionen, Zeiten, Bild-URL, `sourceUrl`, `sourceName`, Hinweise zu Küche/Kategorie.
   Zutaten **nicht** selbst zerlegen – das macht die App-Pipeline.
   Optional: Fotos einzelner Schritte als `stepImages: [{ step, url }]` (`step` = Index in `steps`,
   `url` = absolute http(s)-Adresse eines Bildes, das die öffentliche Seite selbst zeigt; höchstens ein
   Foto pro Schritt). Die App lädt sie über `GET /image` und legt sie wie das Titelbild im Daten-Repo ab
   (`DECISIONS.md` Nr. 141). Der JSON-LD-Extraktor liest sie aus `HowToStep.image`
   (`stepsWithImagesFrom`, `stepImagesOf` in `packages/shared/src/domain/import/recipe-jsonld.ts`, im Worker über `apps/worker/src/extractors/jsonld.ts` erreichbar).

2. **Registrieren:** in `apps/worker/src/extractors/index.ts` den Extraktor zur Registry hinzufügen.
3. **Quellname:** ggf. den Host in der `sourceName`-Zuordnung ergänzen.
4. **Test-Fixture:** eine **selbst geschriebene** HTML-Datei unter `apps/worker/test/fixtures/`, die
   den Aufbau der Seite nachbildet – mit erfundenem Rezepttext. **Niemals echte Rezepttexte oder Bilder
   kopieren** (öffentliches Repository, Urheberrecht).
5. **Test:** in `apps/worker/test/` prüfen, dass der Extraktor das Fixture korrekt ausliest.
6. `pnpm test` und `pnpm lint` ausführen, committen, Pull Request.

Nach dem Merge deployt GitHub Actions den Worker automatisch (falls die Cloudflare-Secrets gesetzt sind).

## Regeln

- Keine inoffiziellen/privaten APIs, kein Login mit fremden Zugangsdaten.
- Der Worker speichert nichts.
- Wie eine Seite ihre Daten einbettet, zeigt das Prüfwerkzeug in der App, ohne Inhalte weiterzugeben:
  [`page-structure.md`](page-structure.md). Seiten, die ihre Daten als JSON für sich selbst einbetten
  (`__NEXT_DATA__` u. Ä.), liest `apps/worker/src/lib/embedded-recipe.ts`.
- Liefert eine Quelle keine Daten (z. B. KptnCook ohne eingebettete Daten), gibt der Worker
  `{ ok: false, error: 'unsupported-source', redirect: 'screenshot' }` zurück – die App leitet dann zum Screenshot-Import.
