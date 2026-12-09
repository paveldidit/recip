# Übergabe: Umsetzung des Usability-Tests (Stand 09.12.2026)

Grundlage ist `docs/usability-test-2026-12.md`. Die Nummern U1–U47 sind die Zeilen dort.
Entscheidungen stehen in `docs/DECISIONS.md`: Nr. 69–83 für die Pakete 1–3 und Nr. 100–115 für die Pakete 3–4.
Die Nummern 84–94 gehören zur Feedback-Runde 1 (andere Sitzung).

Arbeits-Branch: `claude/usability-u11-u31-179684744431113`. Er basiert auf `main` mit PR #10 und #11.
Der alte Branch `claude/focused-clarke-m5lqs9` ist über PR #8 und #9 gemergt und wird nicht mehr benutzt.

## Status je Punkt

| Punkt | Status |
|---|---|
| U1–U7 | in `main` (PR #8) |
| U8–U10 | in `main` (PR #9) |
| U11, U12 | auf dem Branch, Commit „Leftovers: lists, related ingredients …“ |
| U13–U16 | auf dem Branch, Commit „Import: links in text …“ |
| U17–U19 | auf dem Branch, Commit „Ingredient parsing, shopping ranges …“ |
| U20 | bewusst nicht geändert: Ein zweiter Tipp löscht die Bewertung (Nr. 77) |
| U21 | auf dem Branch, Commit „Layout for large text, backup and storage feedback …“ (Nr. 116) |
| U22, U23 | auf dem Branch, Commit „Editor fields, list scroll …“ |
| U24 | auf dem Branch, Commit „Sync badge: error sheet …“ |
| U25, U26 | auf dem Branch, Commit „Editor fields, list scroll …“ |
| U27 | auf dem Branch, Commit „Layout for large text, backup and storage feedback …“ (Nr. 117) |
| U28 | auf dem Branch, gleicher Commit (Nr. 117). Auf echten Geräten noch nicht geprüft |
| U29 | in `main` (PR #8, zusammen mit U1; Test in `e2e/onboarding.spec.ts`) |
| U30, U31 | auf dem Branch, Commit „Editor fields, list scroll …“ |
| U32 | auf dem Branch, gleicher Commit |
| U33 | auf dem Branch, Commit „Bottom navigation with a word under each icon …“ (Nr. 119) |
| U34–U47 | offen (Paket 5) |
| Anrede (Abschnitt 3) | auf dem Branch: alle UI-Texte in „du“ (Nr. 118). `README.md` und `SETUP.md` noch nicht geprüft |
| Abschnitt 3 („Kleinere Verbesserungen“) | offen |

## Reihenfolge fürs Weitermachen

1. Paket 4 ist abgeschlossen.
2. Paket 5 (U33–U47), dazu Hilfe-Seite und Hinweis „Zum Home-Bildschirm“ in den Einstellungen (Nr. 79) und einheitliche Texte.
   Beantwortet: Anrede „du“ (Nr. 118), Wörter unter den Symbolen (Nr. 119). Noch offen aus `docs/handover-2026-12.md`: 11, 12, 13.
3. Danach die kleineren Verbesserungen aus Abschnitt 3.
4. Zum Schluss `docs/handover-2026-12.md` aufräumen (PR #6 ist gemergt, beantwortete Entscheidungen markieren) und einen PR nur auf Wunsch der Nutzer anlegen.

## Stolperstellen

- Die e2e-Tests laufen auf dem fertigen Build. `npx playwright test` in `apps/web` baut neu. `?seed=many` gibt es nur mit `VITE_RECIP_DEMO=1`.
- Im Screenshot-Import gibt es jetzt zwei Datei-Felder (Galerie und Kamera). Tests wählen das Feld ohne `capture`.
- Die Scroll-Wiederherstellung (`app/scroll.ts`) wartet bis zu 5 Sekunden auf die Liste. Tests klicken Links mit `dispatchEvent('click')`, weil Playwright sonst selbst scrollt.
- Neue Entscheidungen in `docs/DECISIONS.md` ab Nr. 120 vergeben, solange parallel andere Sitzungen schreiben.

## Auf einem echten Handy prüfen

- Scroll-Position beim Zurückgehen aus einem Rezept (U22), vor allem auf dem iPhone.
- Sync-Plakette bei Fehler: Ein Tipp öffnet ein Blatt mit der Ursache (U24).
- Link-Import mit einem geteilten Text samt Link (U13) und Wechsel auf eine andere Seite während des Ladens (U16).
- Screenshot aus Instagram oder TikTok: Werden Namen, Likes und Hashtags ignoriert (U15)?
- Fehler der Texterkennung ohne Internet beim ersten Mal: Ist die Meldung oben sichtbar (U14)?
- „Dauerhaft speichern“ in Chrome und Safari: Was antwortet der Browser (U28)?
- Größte Systemschrift auf beiden Handys: Editor, Kochmodus mit zwei Timern, untere Leiste (U21).

## Bemerkt, aber nicht angefasst

- „Schnell“ als Suchwort heißt höchstens 30 Minuten (Nr. 82). Den Wert könnte man später einstellbar machen.
- „200 g Feta, gewürfelt“ wird auf der Einkaufsliste zu zwei Einträgen (Nebenwirkung von Nr. 74).
