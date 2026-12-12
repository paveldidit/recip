# Übergabe reciP (Stand 09.12.2026)

Zwei Chats zusammengefasst: **„reciP App Feedback“** (Rückmeldungen vom Handy, umgesetzt in PR #6)
und **„reciP App Usability Testing“** (Test mit zwei simulierten Personen, noch nichts umgesetzt).
Die vollständige Befundliste des Tests steht in [`usability-test-2026-12.md`](usability-test-2026-12.md).
Die Nummern „U1“ usw. unten beziehen sich auf deren Abschnitt 1 und 2.

Diese Datei und die Befundliste sind Arbeitsnotizen. Wenn alles erledigt ist, können beide gelöscht werden.

## 1. Stand

**PR #6, Branch `ccr-feca6903-3f734v`, noch nicht gemergt.** Alle Prüfungen sind grün:
`pnpm check`, `pnpm e2e` und `pnpm check:privacy`. Der PR enthält:

- Hell, Dunkel oder „Wie das Handy“ (Standard hell), ein helleres dunkles Schema und eine Statusleiste in Hintergrundfarbe.
- Mehr Abstand bei Labels, Rezeptzeilen und im Editor.
- Bildausschnitt: Der Screenshot ist in voller Breite scrollbar, ein Tipp setzt einen Rahmen, der sich verschieben und an den Ecken ändern lässt.
- Texterkennung für KptnCook:
  - Unsichere Zeilen werden verworfen, App-Knöpfe ignoriert.
  - Aus „ii“ wird „ü“.
  - Unlesbare Brüche werden zu ½ und bekommen den Hinweis „Menge prüfen“.
- Screenshots aus der Zwischenablage einfügen, per Knopf oder mit langem Tippen.
- Android: Teilen → reciP nimmt Bilder an und öffnet den Screenshot-Import. Links laufen über denselben Weg.
- Englische Rezepte:
  - Deutsche Zutatennamen in der Anzeige, abschaltbar.
  - cups, oz und lb im Schritttext werden umgerechnet.
- Tags in einheitlichen deutschen Namen (`packages/shared/config/tags.ts`).
- Slogans entfernt. Die Regel für sachliche Texte steht in `CLAUDE.md`.
- Entscheidungen 61–68 in `docs/DECISIONS.md`, README und SETUP aktualisiert.

**Usability-Test:** Er lief auf dem alten Stand von `main`, also ohne PR #6. Ergebnis: 32 Fehler,
15 Bedienprobleme und etwa 18 Kleinigkeiten. Am Code wurde dafür noch nichts geändert.

**Überschneidungen zwischen beiden:**

| Thema | Stand |
|---|---|
| U38 iPhone-Teilen | Für Bilder gibt es jetzt die Zwischenablage. Offen bleiben eine Anleitung für TikTok/Instagram und der „Einfügen“-Knopf beim Link-Import. |
| U44 kleine Schrift und Knöpfe | Nur Labels und Rezeptzeilen sind großzügiger. Die 44-px-Knöpfe sind noch offen. |
| U14, U15 Screenshot-Import | Die Zuordnung wurde in PR #6 für KptnCook verbessert. Social-Media-Screenshots (U15) und die verdeckte Fehlermeldung (U14) bitte nach dem Merge neu prüfen. |
| U10 Suche | Tags werden jetzt in beiden Sprachen gefunden. Zutaten auf Englisch („chicken“) und Wortteile („suppe“) sind noch offen. |
| A47 „Los geht's“ | Der Knopf heißt jetzt „Weiter“, der Doppeltipp ist nicht geprüft. |
| Anrede (A37) | Neue Texte in PR #6 nutzen „ihr“ wie der Rest der App. Der Test empfiehlt „du“, siehe Entscheidung 10. |

## 2. Offene Entscheidungen

> Stand 12.12.2026: Alle Fragen sind beantwortet. 1–5, 7 (69–76), 6 (119), 8 und 9 (Pakete 3–4), 10 (118), 11–13 (152): Große Schrift ist kein Problem, ein Übersetzen-Knopf soll später mit KI kommen, die Tag-Liste bleibt.

1. **Farbschemata:** Welche der 5 Vorschläge bleiben, und was soll sich ändern?
   Übersicht: https://claude.ai/artifact/Q2twa4Hbcu8yWpXsf5awG4. Die Schlüsselfarben (hell/dunkel):

   | Schema | Akzent | Zweitfarbe | Hintergrund |
   |---|---|---|---|
   | Salbei (aktuell) | #5E7D6A / #8DAF9A | #F1E9DA / #3F382C | #FFFFFF / #1F2522 |
   | Taubenblau | #5C7796 / #8AA9CB | #FAE6D5 / #453528 | #FFFFFF / #1F2429 |
   | Terrakotta | #A36146 / #DB9073 | #DCF0E0 / #2E3E31 | #FFFCF9 / #27221D |
   | Olive | #757947 / #A6AB75 | #FAE7C9 / #45361D | #FFFFFF / #24241D |
   | Pflaume | #936578 / #C894AA | #F7E7D5 / #433728 | #FFFFFF / #272124 |

   Jedes Schema hat 18 Farben pro Modus und 3 Platzhalterfarben. Die Farben für Fehler und Warnungen sind in allen Schemata gleich.
   Bei Terrakotta liegt der Akzent nah an der Fehlerfarbe.
2. **Reihenfolge:** Zuerst die Fehler mit Datenverlust (U1–U7) und danach die Farbschemata (Empfehlung), oder umgekehrt?
3. **Gelöschte Rezepte:** Nur „Rückgängig“ direkt nach dem Löschen, oder zusätzlich ein Papierkorb für 30 Tage?
4. **Timer:** Sollen Timer überall in der App weiterlaufen, mit einer schwebenden Leiste (Empfehlung)? Oder soll nur die Zurück-Taste im Kochmodus nachfragen?
5. **Einrichtung:** Bei fehlgeschlagenem Verbindungstest nicht weiterlassen, oder speichern mit Warnung? Soll das zweite Handy den Namensschritt überspringen?
6. **Untere Leiste:** Text unter die Symbole setzen?
7. **Einkaufsliste:** Getippten Text immer behalten? Bei Komma und „und“ in mehrere Einträge aufteilen?
8. **Vegan-Erkennung:** Wie zählen optionale tierische Zutaten? Sollen unbekannte Zutaten „bitte prüfen“ ergeben statt „vegan“?
9. **Suche:**
   - Bei „vegan schnell“ einen Hinweis „ähnliche Treffer“ zeigen, oder solche Wörter als Filter erkennen?
   - Deutsche und englische Zutatennamen gleich behandeln, sodass „Knoblauch“ auch „garlic“ findet?
10. **Anrede:** Überall „du“ oder überall „ihr“?
11. **Große Schrift und Knöpfe (Barrierefreiheit):** Wie wichtig sind sie für euch zwei?
12. **Später, mit KI:** Ein Knopf „Rezept auf Deutsch übersetzen“, ja oder nein?
13. **Tag-Liste** (`packages/shared/config/tags.ts`): Fehlen Tags, die ihr oft nutzt?

## 3. Todos am echten Handy

- **Android, Teilen:**
  - Aus Google Fotos → Teilen → reciP testen.
  - Fehlt reciP im Menü, die App vom Startbildschirm entfernen und neu installieren.
- **Bildausschnitt und Texterkennung:** Mit neuen KptnCook-Screenshots testen. Die Texterkennung beim ersten Mal im WLAN starten, weil sie Daten nachlädt.
- **iPhone:**
  - „Aus Zwischenablage einfügen“ testen und den „Einfügen“-Knopf beim Link-Import.
  - Langes Drücken auf ein Rezept: Öffnet sich ein Safari-Linkmenü?
  - Klingelt der Timer, wenn der Stummschalter an ist?
- **Home-Bildschirm:** Läuft reciP auf beiden Handys als Home-Bildschirm-App? Sonst kann Safari die Daten löschen.
- **Speicher:** Unter Einstellungen → Speicher auf „Dauerhaft speichern“ tippen. Kommt eine Rückmeldung?

## 4. Nächste Schritte

1. Den Handytest aus Abschnitt 3 machen und PR #6 mergen. Danach ist der Branch `claude/epic-galileo-ucs0c3` überflüssig, seine Datei ist hier enthalten.
2. Die Entscheidungen aus Abschnitt 2 beantworten und in `docs/DECISIONS.md` festhalten.
3. Neuer Branch von `main`. Danach in kleinen Paketen, jedes mit Test, `pnpm check` und `pnpm e2e`:
   1. Fehler mit Datenverlust und Vertrauen (U1–U7).
   2. Farbschemata:
      - Schemata in `packages/shared/config/brand.ts` ablegen.
      - `brandCss()` erzeugt pro Schema Variablen für ein Attribut `data-color-theme`, zusätzlich zu `data-theme`.
      - Die Wahl wird in `localStorage` gespeichert wie `recip.theme`.
      - `themeBootScript()` und `apps/web/src/services/theme.ts` lassen auch `theme-color` dem Schema folgen.
      - Die Auswahl kommt in `apps/web/src/features/settings/sections/DisplaySection.tsx`.
   3. Suche, Reste und Import (U8–U16).
   4. Zutaten-Erkennung und Layout (U17–U32).
   5. Bedienprobleme (U33–U47) und Texte vereinheitlichen.
4. Einen PR auf `main` erstellen, mit deutscher Zusammenfassung.

## Satz für den neuen Chat

> Lies CLAUDE.md und docs/handover-2026-12.md (nach dem Merge von PR #6 auf `main`, vorher auf
> Branch `ccr-feca6903-3f734v`). Meine Antworten auf die offenen Entscheidungen: … Dann fang mit
> Schritt 3 an.
