# Übergabe: Gesamtüberblick (Stand 09.12.2026, abends)

Diese Datei sagt, was live ist, was offen ist und wo die Einzelheiten stehen. Sie ist der Einstieg für
einen neuen Chat. Die Einzelübergaben stehen daneben:

| Datei | Inhalt |
|---|---|
| [`handover-bugs.md`](handover-bugs.md) | Feedback-Runde 1 (`feedback.md`, Einträge 1–8): Stand je Punkt, Reste, Prüfliste fürs Handy. |
| [`handover-changes.md`](handover-changes.md) | Usability-Test (`usability-test-2026-12.md`, U1–U47): Stand je Punkt, Reihenfolge, Stolperstellen. Liegt mit PR #12 in `main`. |
| [`handover-2026-12.md`](handover-2026-12.md) | Ältere Gesamtübergabe. Teile sind überholt, offene Entscheidungen dort noch gültig. Zum Schluss aufräumen. |
| [`feedback.md`](feedback.md) | Rückmeldungen vom Handy mit Status. |
| [`usability-test-2026-12.md`](usability-test-2026-12.md) | Befundliste U1–U47. |
| [`DECISIONS.md`](DECISIONS.md) | Alle Entscheidungen. Nächste freie Nummer: 120. |

## Was live ist

- Alle Rückmeldungen und der Usability-Test bis U10 sowie U29 (PR #6, #8, #9).
- Feedback-Runde 1: Kochmodus, Katalog (Mus, Pasten), „Menge geraten“, Titel im Screenshot-Import,
  Zuschnitt, Kamera-Knopf, Startseite mit direkten Knöpfen, Menüleiste bei offener Tastatur,
  Balkenfarbe (PR #10, #11).
- Sobald PR #12 gemergt ist: U11–U19, U21–U28, U30–U33 (Reste-Seite, Import, Zutaten, Editor,
  Layout für große Schrift, Sync-Fehlerblatt, untere Leiste mit Wörtern, „du“ in allen Texten).

## Was offen ist

1. **Usability-Test Paket 5:** U34–U47, danach die kleineren Verbesserungen (Abschnitt 3 der Befundliste),
   Hilfe-Seite und Hinweis „Zum Home-Bildschirm“ in den Einstellungen (Nr. 79). Beginn mit U34.
2. **Rest der Feedback-Runde:** Erkennung kleiner Brüche, heller Titeltext auf Fotos (Weiß-Maske, Nr. 88),
   Erkennung von Kochbuchseiten. Alles erst mit echten Fotos prüfen.
3. **Balkenfarbe unten:** Das Manifest kennt nur eine Farbe. Im Dunkelmodus und bei anderen Farbschemata
   bleibt die Leiste hell (Nr. 94).
4. **`README.md` und `SETUP.md`:** Anrede („du“) noch nicht geprüft.
5. **Aufräumen:** `handover-2026-12.md` überarbeiten, beantwortete Entscheidungen markieren.
6. **Rückmeldungen aus einem Sammel-Chat („INPUT“, noch nicht umgesetzt, nichts gepusht):**
   - **Zähler „1 von 1 fertig“ in der Import-Warteschlange** (`ImportHubPage.tsx`, `InboxPage.tsx`,
     `JobList.tsx`, Text `t.import.queue.summary`). „Fertig“ zählt auch Fehlschläge, Duplikate und
     Einträge zur Prüfung, und der Zähler bleibt stehen, bis jemand „Liste leeren“ drückt.
     Vorschlag: Zähler nur zeigen, solange etwas läuft oder wartet, bei einem einzelnen Auftrag gar nicht,
     am Ende ein Ergebnis nennen („Importiert“, „1 zu prüfen“) mit Link zum Rezept oder Posteingang.
   - **Rezepte im Auswahlmodus löschen** (`RecipeListPage.tsx`). Die untere Leiste hat nur „Zu Sammlung
     hinzufügen“. Vorschlag: „Löschen“ mit Rückfrage („3 Rezepte in den Papierkorb verschieben?“), danach
     endet der Auswahlmodus. `deleteRecipe` und der Papierkorb (30 Tage) gibt es schon.
     **Offene Entscheidung der Nutzer:** zweiter Knopf neben „Zu Sammlung hinzufügen“ oder ein „Mehr“-Menü?
   - **Startseite, Rückmeldung vom 12.12.2026:**
     - Die zwei großen Kacheln „Überrasch mich“ und „Was muss weg?“ oben auf der Startseite sollen
       wegfallen, weil beide Ziele schon in der unteren Navigation stehen
       (`RecipeListPage.tsx`, Block mit `ActionTile`; die Texte `tileRandom`, `tileRandomHint`,
       `tileLeftovers`, `tileLeftoversHint` in `i18n/de/recipes.ts` entfallen dann auch).
     - Die beiden Knöpfe oben rechts zum Hinzufügen sollen dieselbe Farbe haben. Aktuell ist
       „Rezept importieren“ (Pfeil nach unten) hervorgehoben (`variant="primary"`), „Neues Rezept“
       (Plus) ist grau (`variant="secondary"`).
     - „Neues Rezept“ soll einen Stift als Symbol bekommen. Das Plus soll danach der andere Knopf haben
       („Rezept hinzufügen“, gemeint ist vermutlich der Import-Knopf mit dem Pfeil). **Zu klären:**
       Soll der Import-Knopf wirklich ein Plus bekommen, und wie soll er beschriftet sein
       („Rezept importieren“ oder „Rezept hinzufügen“)?
     - **Wichtig für den Chat, der das umsetzt:** Der Sammel-Chat hat auf einem alten Stand gesucht und
       das Plus bei „Neues Rezept“ nicht gefunden, weil es erst seit PR #11 existiert (seitdem gibt es
       keinen Auswahl-Dialog „Rezept hinzufügen“ mehr, sondern zwei Knöpfe direkt in der Kopfzeile). Vor
       dem Umsetzen `git fetch` und von aktuellem `main` aus arbeiten. Die e2e-Tests
       (`apps/web/e2e/home-header.spec.ts`, `helpers.ts`) suchen die Knöpfe über ihre Namen, bei einer
       Umbenennung mitziehen.
   - Der Chat wartet auf das Zeichen, dass die Sammlung komplett ist. Vor dem Umsetzen nachfragen,
     ob weitere Punkte dazukommen.

## Auf dem Handy prüfen (nichts davon ist auf einem echten Gerät getestet)

Die vollständigen Listen stehen in `handover-bugs.md` und `handover-changes.md`. Zuerst diese:

1. Zuschnitt im Screenshot-Import: Wischen scrollt die Seite, „Ausschnitt übernehmen“, Rezept anlegen.
2. Kamera in der installierten App (Einzel- und Stapel-Import).
3. Tastatur offen: Menüleiste weg, Formular springt nicht.
4. Größte Systemschrift: Editor, Kochmodus, untere Leiste (U21).
5. Zurück aus einem Rezept: Scrollposition der Liste (U22), vor allem auf dem iPhone.
6. Untere Leiste mit Wörtern unter den Symbolen (U33).
7. Unterer Balken der installierten App: wirkt erst nach dem Update der App oder nach neuem
   Hinzufügen zum Startbildschirm.

## So geht es weiter

- Neuer Chat im Repo `recip`. Als Erstes `CLAUDE.md` und diese Datei lesen, dann `git fetch` und prüfen,
  welche PRs offen sind.
- Pro Aufgabe ein eigener Branch von aktuellem `main`. Zwei Chats nie auf demselben Branch.
- Nummern in `DECISIONS.md` vorher abstimmen, wenn mehrere Chats parallel schreiben: Feedback-Runde 84–94,
  Usability-Test 100–119, danach ab 120.
- Vor jedem PR `main` in den Branch holen, dann `pnpm check`, `pnpm e2e` und `pnpm check:privacy`.
- PRs legt man nur auf Wunsch an. Gemergt wird nur von den Nutzern.
- Wenn eine Änderung die Bedienung verändert (etwa Knöpfe entfernen), die e2e-Hilfen in
  `apps/web/e2e/helpers.ts` mitziehen und die ganze e2e-Suite laufen lassen, nicht nur einzelne Tests.

## Reste im Repository

Diese Branches sind erledigt und können auf GitHub gelöscht werden: `ccr-feca6903-3f734v`,
`claude/docs-cleanup-1796789035`, `claude/focused-clarke-m5lqs9`, `claude/relaxed-sagan-c6rg09`,
`claude/secrets-overview-1796789213`, `claude/setup-cloudflare-token-179678794730175`,
`claude/worker-deploy-retry-179678860027685`. Nach dem Merge von PR #12 kommt
`claude/usability-u11-u31-179684744431113` dazu.
