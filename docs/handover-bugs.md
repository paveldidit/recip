# Übergabe: Feedback-Runde 1 (`docs/feedback.md`, Einträge 1 bis 8)

Stand: 09.12.2026, Branch `ccr-00a7a6ce-oobt8a` (PR #11). Entscheidungen dazu stehen in
`docs/DECISIONS.md` Nr. 84 bis 94. Geprüft: Lint, Typecheck, 748 Unit-Tests, Build,
Datenschutz-Prüfung und 50 Playwright-Tests (Pixel 7 und iPhone 14 emuliert) grün.

## Stand je Punkt des Auftrags

| Punkt | Rückmeldung | Status | Commit | Was offen bleibt |
|---|---|---|---|---|
| 1 Butter im falschen Schritt | 8 | erledigt | `82b852f` | – |
| 2 Cashewmus eigene Zutat | 8 | erledigt | `6cad0c6` | Alte Rezepte behalten die alte Zuordnung, bis man sie im Editor speichert. |
| 3 Brüche, geratene Mengen | 1, 8 | teilweise | `0a90b40`, `b5bb31d` | „Menge geraten“ wird gespeichert und angezeigt. Kleine Brüche, die die Texterkennung verstümmelt („Y,“, „1%;“), werden weiter nur als ½ geraten. Alte Rezepte haben keine Markierung. |
| 4 Titel zusammenfassen und markieren | 1 | teilweise | `b5bb31d` | Heller Text auf Fotos wird weiterhin schlecht erkannt. Möglicher nächster Schritt: Weiß-Maske für den oberen Bildbereich (Nr. 88, etwa ein halber Tag), vorher mit echten Screenshots prüfen. |
| 5 Wischen im Zuschnitt | 2 | erledigt | `0b4645f` | Auf dem Pixel 9 prüfen. |
| 6 „Ausschnitt übernehmen“ | 4 | erledigt | `0b4645f` | Ursache des ersten Fehlversuchs nicht sicher geklärt (wahrscheinlich ein stiller Fehler beim Ausschneiden, jetzt mit Meldung). |
| 7 Kamera, Umbenennung | 5 | erledigt, Erkennung offen | `a5d34c7` | Ob die Kamera in der installierten App aufgeht, und wie gut Kochbuchseiten erkannt werden, ist nur auf dem Handy prüfbar. |
| 8 Startseite ohne Blatt | 6 | erledigt | `8e358e7`, `f1f6e79` | – |
| 9 Menüleiste über der Tastatur | 3 | erledigt | `b8f179c` | Mit echter Tastatur auf dem Pixel 9 prüfen. |
| 10 Weißer Balken unten | 7 | erledigt mit Grenze | `2d1730b`, `f1f6e79` | Siehe unten. |

Zählung: 7 Punkte erledigt (1, 2, 5, 6, 8, 9, 10), 3 erledigt mit offenen Resten (3, 4, 7).
Offen sind also keine Punkte ganz, sondern Teile von 3, 4, 7 und 10 sowie die Prüfungen auf dem Gerät.

### Punkt 10 im Einzelnen

- Ursache: Chrome färbt die Navigationsleiste der installierten App mit `theme_color` aus dem
  Manifest. Das `theme-color` der Seite wirkt nur oben. Nr. 61 ist korrigiert, Nr. 94 beschreibt es.
- Umgesetzt auf ausdrücklichen Wunsch des Nutzers in dieser Sitzung (`f1f6e79`): `brand.themeColor`
  und `brand.backgroundColor` sind jetzt der App-Hintergrund des Standard-Schemas im hellen Modus
  (`#FBFAF6`) statt `#FFFFFF`.
- Grenze: Das Manifest kennt nur eine Farbe. Im Dunkelmodus und bei anderen Farbschemata bleibt die
  Leiste hell. Eine Farbe pro Schema geht aus der Web-App nicht.
- Hinweis zur Abstimmung: Die Koordinations-Sitzung hatte gemeldet, die Balkenfarbe solle offen
  bleiben. Der Nutzer hat die Änderung danach direkt in dieser Sitzung angeordnet. Wer die Farbarbeit
  macht, sollte `brand.ts` Zeilen zu `themeColor`/`backgroundColor` kennen.

## Unterwegs bemerkt, nicht angefasst

- `docs/feedback.md` hatte auf `main` noch alte Nummern (69 bis 73); in diesem Branch korrigiert.
- Der Rezept-Editor baut Zutaten beim Speichern neu aus dem Text. Unveränderte Zeilen behalten jetzt
  unbekannte Felder (`carryOverIngredients`), eine manuell geänderte Katalog-Zuordnung einer
  unveränderten Zeile würde aber weiter vom Parser überschrieben. Nicht geprüft, ob das vorkommt.
- `maismehl` steht als Synonym bei Polenta, „corn flour“ bei Speisestärke (im Englischen mehrdeutig).
  Nicht geändert.
- Head-Wort-Regel (Nr. 84): Bei Synonymen wie „peanut butter“ wird „butter“ als Suchbegriff genutzt;
  enthält ein Rezept Erdnussbutter, aber keine Butter, zeigt „Butter schmelzen“ die Erdnussbutter.
  Eher selten, nicht geändert.
- Testhilfe `window.__recipFakeOcr` gibt es nur in Dev- und Demo-Builds (geprüft: nicht im
  Produktions-Build).

## Reihenfolge zum Weitermachen

1. PR #11 prüfen und zusammenführen.
2. Auf dem Pixel 9 die Liste unten durchgehen und Ergebnisse in `docs/feedback.md` notieren.
3. Mit echten Screenshots die Weiß-Maske für Titel prüfen (Nr. 88), danach entscheiden.
4. Nach Tests mit Kochbuchseiten entscheiden, ob die Erkennung für Fotos erweitert wird.

## Auf dem echten Handy zu prüfen

1. Zuschnitt: Wischen auf dem Bild scrollt die Seite, nur Rahmen und Ecken verschieben den Ausschnitt.
2. „Ausschnitt übernehmen“, dann „Rezept anlegen“: Das Rezept hat das Bild. Falls eine Fehlermeldung
   kommt, notieren, bei welchem Bild.
3. „Foto aufnehmen“ in der installierten App öffnet die Kamera (Einzel- und Stapel-Import).
4. Tastatur offen: Menüleiste weg, Formular springt nicht.
5. Neu importiertes Rezept mit unlesbarem Bruch: „Menge geraten“ in Zutatenliste und Kochmodus.
6. Unterer Balken im hellen Modus in App-Farbe. Wirkt erst nach Update der installierten App (bis zu
   etwa einem Tag) oder nach Löschen und neuem Hinzufügen zum Startbildschirm.
7. Kochbuchseiten fotografieren: einspaltig, zweispaltig (Zutaten neben Zubereitung), schräg oder mit
   Schatten, gewölbt an der Bindung, Zierschrift im Titel, Mengen mit Brüchen. Notieren, welche Zeilen
   falsch gelesen oder zugeordnet werden. Keine Fotos ins Repository legen.
