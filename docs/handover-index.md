# Übergabe: Gesamtüberblick (Stand 12.12.2026)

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
2. **Rest der Feedback-Runde (Texterkennung beim Foto- und Screenshot-Import).** Alle drei Punkte brauchen
   zuerst echte Bilder der Nutzer. Ohne sie nicht am Code weiterarbeiten.
   - **Kleine Brüche:** Kann die Erkennung ein klein gedrucktes ¼ oder ⅓ nicht lesen, setzt die App ½ ein und
     markiert die Zeile mit „Menge geraten“. Die Markierung funktioniert, das richtige Lesen der Brüche
     ist offen. Bekannte Fehlformen: „Y,“, „v,“, „1%;“.
   - **Heller Titeltext auf Fotos:** Weiße Schrift über einem Foto (typisch bei KptnCook-Screenshots) wird oft
     falsch gelesen. Im Test wirksam war eine Maske nur für den oberen Bildbereich (fast weiße Pixel schwarz,
     alles andere weiß), siehe `DECISIONS.md` Nr. 88. Aufwand etwa ein halber Tag. Vorher mit echten
     Screenshots prüfen, weil helle Teller oder Lichter im Foto Zeichensalat erzeugen können.
   - **Kochbuchseiten:** Der Kamera-Knopf ist da. Wie gut abfotografierte Buchseiten erkannt werden
     (einspaltig, zweispaltig, schräg, gewölbt, Zierschrift), ist nicht getestet. Erst Ergebnisse von
     echten Fotos sammeln (Prüfliste unten, Punkt 12), dann entscheiden.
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
     - Entschieden am 12.12.: Der Import-Knopf bekommt das Plus und heißt weiter **„Rezept importieren“**.
       Der Knopf zum Anlegen bekommt den Stift und heißt **„Rezept erstellen“** (statt „Neues Rezept“).
     - **Wichtig für den Chat, der das umsetzt:** Der Sammel-Chat hat auf einem alten Stand gesucht und
       das Plus bei „Neues Rezept“ nicht gefunden, weil es erst seit PR #11 existiert (seitdem gibt es
       keinen Auswahl-Dialog „Rezept hinzufügen“ mehr, sondern zwei Knöpfe direkt in der Kopfzeile). Vor
       dem Umsetzen `git fetch` und von aktuellem `main` aus arbeiten. Die e2e-Tests
       (`apps/web/e2e/home-header.spec.ts`, `helpers.ts`) suchen die Knöpfe über ihre Namen, bei einer
       Umbenennung mitziehen.
   - **Stand 12.12.:** Die Nutzer haben die Runde als komplett freigegeben. Alle Punkte unter 6 (Zähler,
     Löschen im Auswahlmodus, Kacheln, Kopfzeilen-Knöpfe) setzt der Chat „Feedbackrunde 12.12.: Startseite,
     Auswahl-Löschen, Import-Zähler“ um, auf einem eigenen Branch. Wenn dessen PR gemergt ist, diesen
     Punkt 6 hier entfernen.

## Auf dem Handy prüfen (nichts davon ist auf einem echten Gerät getestet)

Getestet wurde bisher nur in emulierten Browsern (Pixel 7, iPhone 14). Auf dem Pixel 9 durchgehen, Punkte
zum iPhone auch dort. Ergebnisse in `feedback.md` oder einem Sammel-Chat notieren und hier abhaken.

**Darstellung**

- [ ] 1. Untere Leiste: Unter jedem Symbol steht ein Wort. Alles lesbar, nichts abgeschnitten? (U33)
- [ ] 2. Größte Systemschrift am Handy einstellen: Editor, Kochmodus mit zwei Timern und untere Leiste
  ansehen. Läuft etwas über den Rand? (U21)
- [ ] 3. Unterer Balken der installierten App ist cremefarben statt weiß. Wirkt erst nach einem App-Update
  (bis zu etwa einem Tag) oder nach Löschen und neuem Hinzufügen zum Startbildschirm. Im Dunkelmodus
  bleibt er hell (Nr. 94).

**Bedienung**

- [ ] 4. Tastatur offen (z. B. im Editor): Die Menüleiste unten verschwindet, das Formular springt nicht.
- [ ] 5. Zurück aus einem Rezept: Die Liste steht wieder an derselben Stelle, vor allem auf dem iPhone. (U22)
- [ ] 6. Sync-Fehler: Ein Tipp auf die Sync-Plakette öffnet ein Blatt mit der Ursache. (U24)

**Import**

- [ ] 7. Kamera-Knopf in der installierten App öffnet die Kamera (Einzel- und Stapel-Import).
- [ ] 8. Zuschneiden: Wischen auf dem Bild scrollt die Seite, nur Rahmen und Ecken verschieben den
  Ausschnitt. Dann „Ausschnitt übernehmen“ und „Rezept anlegen“: Hat das Rezept das Bild? Bei einer
  Fehlermeldung notieren, bei welchem Bild.
- [ ] 9. Screenshot mit unlesbarem Bruch: „Menge geraten“ steht in der Zutatenliste und im Kochmodus.
- [ ] 10. Link teilen: Einen Text mit Link aus einer anderen App teilen. Wird der Link gefunden? (U13)
  Während des Ladens auf eine andere Seite wechseln: kein erzwungener Sprung in den Editor. (U16)
- [ ] 11. Screenshot aus Instagram oder TikTok: Namen, Likes und Hashtags werden ignoriert. (U15)
  Ohne Internet beim ersten Mal: Die Fehlermeldung der Texterkennung ist oben sichtbar. (U14)
- [ ] 12. Kochbuchseiten fotografieren: einspaltig, zweispaltig (Zutaten neben Zubereitung), schräg oder mit
  Schatten, gewölbt an der Bindung, Zierschrift im Titel, Mengen mit Brüchen. Notieren, welche Zeilen
  falsch gelesen oder zugeordnet werden. Keine Fotos ins Repository legen.
- [ ] 13. „Dauerhaft speichern“ in Chrome und Safari: Was antwortet der Browser? (U28)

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
