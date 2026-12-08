# KI-Funktion aktivieren

Die KI-Funktionen sind vorbereitet, aber noch nicht eingeschaltet. Der API-Schlüssel eines
KI-Anbieters liegt **nur** als Secret im Cloudflare Worker – niemals in der App oder im Repository.

## Bausteine

- **Worker:** Routen unter `/ai/*` (`apps/worker/src/routes/ai.ts`) antworten derzeit mit
  `501 ai-not-configured`. Der Schlüssel heißt `AI_API_KEY` (Worker-Secret).
- **App:** Schnittstelle `AiService` (`packages/shared/src/contracts/ai.ts`). Derzeit ist
  `UnavailableAiService` aktiv (`apps/web/src/adapters/ai/unavailable.ts`), die keine Fähigkeiten meldet.
  Die UI zeigt KI-Knöpfe nur, wenn `useAiCapability('…')` wahr ist.

Geplante Fähigkeiten (`AiCapability`): `recipe-from-images` (Screenshot/Foto direkt als Rezept),
`fix-import` (unsaubere Imports korrigieren), `substitutions` (Ersatz für fehlende Zutaten),
`recipes-from-leftovers`, `classify` (Küche, warm/kalt, Tags).

## Schritte

1. **Secret setzen:** im Code-Repo unter *Settings → Secrets and variables → Actions* ein Secret
   `AI_API_KEY` anlegen und im Workflow `.github/workflows/deploy-worker.yml` analog zu `RECIP_KEY`
   per `wrangler secret put AI_API_KEY` übertragen.
2. **Worker:** in `apps/worker/src/routes/ai.ts` die Routen implementieren, z. B.
   `GET /ai/capabilities` → Liste der Fähigkeiten, `POST /ai/recipe-from-images` → `ImportedRecipe`.
   Immer `ImportedRecipe` zurückgeben, damit die normale Import-Pipeline (Parser, Zuordnung, Prüfen) greift.
   Für Claude-Modelle die aktuelle Anthropic-API verwenden; Bilder als Base64 senden.
3. **App:** `apps/web/src/adapters/ai/worker-ai.ts` mit einer `AiService`-Implementierung anlegen,
   die die Worker-Routen aufruft (URL + `x-recip-key` aus `getWorkerConfig()`), und beim Start in
   `apps/web/src/app/bootstrap.ts` mit `setAiService(new WorkerAiService())` aktivieren.
4. **Klassifizierer (optional):** einen KI-Klassifizierer in `packages/shared/src/domain/classify/` registrieren
   (die Regeln laufen weiter als Fallback).
5. **UI:** an den passenden Stellen Knöpfe mit `useAiCapability(...)` einblenden (z. B. im Screenshot-Import
   „Mit KI erkennen“, in „Was muss weg?“ „Rezeptideen von der KI“).
6. Tests mit gemocktem Worker, `pnpm check`, Pull Request.

Kosten: KI-Anbieter berechnen pro Anfrage. Ein Rate-Limit im Worker schützt vor Überraschungen.
