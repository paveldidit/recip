# KI-Funktionen

Die KI-Funktionen laufen über Claude (Anthropic) im Import-Dienst. Sie sind fertig eingebaut und
schalten sich ein, sobald der Worker das Secret `AI_API_KEY` hat (Anleitung für den Auftraggeber:
`SETUP.md`, Schritt 6.5). Der Schlüssel liegt **nur** als Worker-Secret vor – nie in der App, nie im Repository.

## Ablauf

```
App (useAiCapability) ──GET /ai/capabilities──▶ Worker ──(nur mit AI_API_KEY)──▶ Claude API
App (WorkerAiService) ──POST /ai/<route>──────▶ Worker: Eingabe prüfen → Claude (strukturierte JSON-Ausgabe)
                                                        → Ergebnis prüfen/normalisieren → ImportedRecipe …
```

- Ohne Schlüssel liefert `/ai/capabilities` eine leere Liste; alle anderen `/ai/*`-Routen antworten
  `501 ai-not-configured`. Die App zeigt KI-Knöpfe nur, wenn `useAiCapability('…')` wahr ist.
- Rezepte kommen immer als `ImportedRecipe` zurück und laufen durch die normale Import-Pipeline
  (Parser, Katalog-Zuordnung, Klassifizierung, Eingang mit Hinweis `ai-unchecked`).

## Bausteine

| Teil | Datei |
|---|---|
| Claude-Aufruf (SDK, strukturierte Ausgabe, Refusal-Fallback) | `apps/worker/src/ai/claude.ts` |
| JSON-Schemas der Antworten | `apps/worker/src/ai/schemas.ts` |
| Prüfen/Normalisieren der Modell-Ausgabe | `apps/worker/src/ai/normalize.ts` |
| Routen, Prompts, Eingabe-Grenzen | `apps/worker/src/routes/ai.ts` |
| Eigenes Rate-Limit (10/min) | `apps/worker/src/lib/rate-limit.ts`, `wrangler.toml` (`AI_RATE_LIMITER`) |
| Client in der App | `apps/web/src/adapters/ai/worker-ai.ts` |
| Hooks und Aktionen für die UI | `apps/web/src/services/ai.ts` |
| Texte | `apps/web/src/i18n/de/ai.ts` |

## Routen

| Route | Eingabe | Ausgabe | UI |
|---|---|---|---|
| `GET /ai/capabilities` | – | `{ capabilities }` | blendet Knöpfe ein/aus |
| `POST /ai/recipe-from-images` | `{ images: [{ mediaType, data(base64) }] }` (1–6, je ≤ 3,5 MB) | `{ recipe }` | Screenshot-Import, Screenshot-Stapel |
| `POST /ai/fix-import` | `{ recipe }` | `{ recipe }` | Prüfen-Seite „Mit KI aufräumen“ |
| `POST /ai/recipes-from-leftovers` | `{ ingredients: string[] }` (1–15) | `{ recipes }` (3) | „Was muss weg?“ |
| `POST /ai/substitutions` | `{ ingredient, recipeTitle? }` | `{ suggestions }` | Rezept → „…“ → „Ersatz finden“ |
| `POST /ai/classify` | `{ recipe }` | `{ suggestion }` | (noch nicht in der UI; die Regel-Klassifizierer reichen) |

Fehlercodes: `ai-refused` (422), `no-recipe-found` (422), `ai-rate-limited`/`rate-limited` (429),
`ai-auth`, `ai-incomplete`, `ai-failed` (502), `invalid-input` (400/413). Die App übersetzt sie in `t.ai.errors`.

## Modell und Einstellungen

- Standardmodell in `DEFAULT_AI_MODEL` (`apps/worker/src/ai/claude.ts`). Überschreiben ohne Code-Änderung:
  Repository-Variable `AI_MODEL` (GitHub → Settings → Secrets and variables → Actions → **Variables**),
  dann den Worker-Workflow erneut starten.
- `output_config.effort` pro Route (`low` für Ersatz/Klassifizierung, `medium` sonst).
- Server-seitige Fallbacks (`fallbacks: "default"`): lehnt ein Sicherheitsfilter fälschlich ab,
  beantwortet ein anderes Modell die Anfrage.

## Neue KI-Funktion hinzufügen

1. `AiCapability` in `packages/shared/src/contracts/ai.ts` und Methode in `AiService` ergänzen.
2. Schema in `schemas.ts`, Route in `routes/ai.ts` (Eingabe begrenzen, Ausgabe normalisieren), Capability in `AI_CAPABILITIES`.
3. Methode in `WorkerAiService`, Aktion in `services/ai.ts`, Knopf mit `useAiCapability(...)`, Texte in `i18n/de/ai.ts`.
4. Tests: Worker mit `FakeModel` (`apps/worker/test/ai.test.ts`), App mit gemocktem `fetch`
   (`worker-ai.test.ts`), E2E mit simuliertem Worker (`apps/web/e2e/ai.spec.ts`). Nie echte KI in Tests.
