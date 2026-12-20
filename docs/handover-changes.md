# Übergabe: Umsetzung des Usability-Tests (Stand 12.12.2026)

Grundlage ist `docs/usability-test-2026-12.md`. Die Nummern U1–U47 sind die Zeilen dort.
Entscheidungen stehen in `docs/DECISIONS.md`: Nr. 69–83 (Pakete 1–3), 100–119 (Pakete 3–5) und
146–165 (Paket 5 und Abschnitt 3, dieser Branch).

Arbeits-Branch für Paket 5: `claude/usability-paket5-1797075383`, von `main` mit PR #19, #20 und #21.
Noch nicht in `main`. Ein PR wird erst angelegt, wenn die Nutzer es wollen.

## Status je Punkt

| Punkt | Status |
|---|---|
| U1–U33 | in `main` (PR #8, #9, #12) |
| U34 Versteckte Aktionen | Branch, Nr. 146: „Bearbeiten“ unter dem Titel, Wörter unter den Symbolen oben und am Einkaufskorb |
| U35 Posteingang unsichtbar | Branch, Nr. 147: Hinweis auf der Startseite |
| U36 Einrichtung | Branch, Nr. 148: drei Wege klar benannt, Branch-Feld eingeklappt, „Verbindungstext“ |
| U37 Vertrauen in Sync | Branch, Nr. 149: Wolken-Symbol und Satz auf der Einkaufsliste |
| U38, U39 iPhone, TikTok/Instagram | Branch, Nr. 150: Anleitung „So kommt ein Link hierher“, Screenshot-Karte für Video-Links |
| U40 Home-Bildschirm, Sicherung | Branch, Nr. 151: Hinweis in den Einstellungen (auch Nr. 79), Sicherungs-Erinnerung ohne Sync |
| U41 Timer-Alarm | Branch, Nr. 153: klingelt 2 Minuten lang alle 5 Sekunden, `audioSession` auf iOS |
| U42 Rückgängig | Branch, Nr. 154: auch für Sammlungen und „Neu importiert“, Hinweis zum Wischen |
| U43 Ausgegraute Knöpfe | Branch, Nr. 155 |
| U44 Barrierefreiheit | Branch, Nr. 156: nur die Stellen aus dem Test (Antwort Nr. 152) |
| U45 Editor-Platzhalter | Branch, Nr. 157 |
| U46 Hilfe-Seite | Branch, Nr. 159: Mehr → Hilfe |
| U47 Fachwörter | Branch, Nr. 158: „Neu importiert“, „Vorratszutat“, „Verlauf der Synchronisierung“ … |
| Abschnitt 3 | Branch, Nr. 160–165. Nicht umgesetzt: Vorschläge bei leerer Suche (ähnliche Treffer gibt es schon) |
| Anrede in `README.md`, `SETUP.md` | Branch: durchgehend „du“. `docs/secrets-and-privacy.md` nutzt noch „ihr“ |

## Offene Wünsche

- **„Rezept auf Deutsch übersetzen“** mit KI: Die Nutzer wollen den Knopf (Nr. 152). Noch nicht gebaut.
  Er gehört hinter `useAiCapability(...)` und nach `docs/extending/enable-ai.md`.

## Stolperstellen

- „Bearbeiten“ gibt es auf der Rezeptseite zweimal (Knopf und ⋯-Menü). e2e-Tests nehmen `openEditor()`
  aus `e2e/helpers.ts` oder suchen im Dialog „Weitere Aktionen“. Playwright sieht den Rest der Seite auch bei
  offenem `<dialog>`.
- Toasts ohne Knopf verschwinden beim Seitenwechsel, wenn sie älter als 1 Sekunde sind (Nr. 160). Tests, die
  nach einem Seitenwechsel einen Toast erwarten, brauchen einen Knopf im Toast oder müssen schnell sein.
- „Importieren“ (Link) ist nur ohne eingerichteten Import-Dienst gesperrt. Tests, die das Formular prüfen,
  richten vorher einen Import-Dienst ein (siehe `e2e/import.spec.ts`).
- Die Einkaufsliste ist nach Kategorien gruppiert (`main h2`, mit Anzahl: „Gemüse · 1“). Abgehakte Einträge bleiben
  an ihrer Stelle, bis drei Sekunden lang nichts angetippt wurde, dann stehen sie unter „Erledigt (n)“, eingeklappt
  (Nr. 233). Hilfe zum Anlegen: `addShoppingItems` in `e2e/helpers.ts`.
- Die e2e-Tests laufen auf dem fertigen Build. `npx playwright test` in `apps/web` baut neu.

## Auf einem echten Handy prüfen

- Timer bei eingeschaltetem Stummschalter auf dem iPhone: Kommt der Ton? (Nr. 153)
- Langes Drücken auf ein Rezept in der Liste auf dem iPhone: Startet die Auswahl ohne Safari-Menü? (Nr. 164)
- Export: Erscheint „Datei teilen“, und landet die Datei in „Dateien“ bzw. Google Drive? (Nr. 160)
- Einrichtung auf einem neuen Handy: Sind die drei Wege verständlich? (Nr. 148)
