---
name: whats-new
description: Fasst auf Deutsch und ohne Fachwörter zusammen, was sich an der reciP-App seit einem Zeitpunkt geändert hat (gemergte PRs, neue Entscheidungen, neue Handy-Prüfpunkte). Aufruf mit /whats-new, optional mit Zeitangabe wie „seit gestern Abend“, „seit 20.12.“, „seit Paket 30“ oder „seit PR #60“.
argument-hint: "[seit wann, z. B. „seit gestern Abend“, „seit 20.12.“, „seit Paket 30“, „seit PR #60“]"
---

# /whats-new – Was ist neu in reciP?

Zeitangabe vom Aufruf: `$ARGUMENTS`

Dieser Befehl **liest nur**. Nichts im Repository ändern: keine Dateien schreiben, nicht committen, nicht
pushen, keinen Branch wechseln, keine PRs oder Kommentare anlegen. Erlaubt sind `git fetch`, `git log`,
`git show`, `git diff` und lesende `gh api`-Aufrufe.

## 1. Zeitpunkt klären

- Ist oben keine Zeitangabe eingesetzt (leer), frag den Nutzer in einem Satz danach und warte auf die
  Antwort. Beispiele nennen: „seit gestern Abend“, „seit 20.12.“, „seit Paket 30“, „seit PR #60“.
- Zeitzone: Europe/Berlin, wenn der Nutzer nichts anderes sagt. Heute ist das Datum aus der Umgebung.
- Ungenaue Angaben so deuten: „gestern Abend“ = gestern 18:00, „heute früh“ = heute 06:00, „seit 20.12.“ =
  20.12. 00:00, „letzte Woche“ = Montag der Vorwoche 00:00.
- „Seit PR #N“: `merged_at` von PR #N holen (`gh api repos/{owner}/{repo}/pulls/N`). Gemeint sind die
  Änderungen **nach** diesem PR, PR #N selbst also nicht mitzählen.
- „Seit Paket N“: In `docs/handover-index.md` unter „Was live ist“ die Zeile zu Paket N suchen, dort steht
  die PR-Nummer. Dann wie „seit PR #N“ (Paket N selbst nicht mitzählen). Steht keine PR-Nummer dort, im
  Merge-Log nach dem Branch-Namen oder dem Paket im PR-Titel suchen.
- Den gewählten Zeitpunkt in der Antwort oben nennen (z. B. „Seit Montag, 22.12.2026, 06:00 Uhr“).

## 2. Daten holen

`{owner}/{repo}` aus `git remote get-url origin` ablesen.

1. `git fetch origin main`
2. Gemergte PRs: `gh api "repos/{owner}/{repo}/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100"`
   (bei Bedarf `&page=2`), nur Einträge mit `merged_at` ≥ Zeitpunkt. `merged_at` ist UTC, in Berlin-Zeit
   umrechnen. Titel und Beschreibung (`body`) lesen.
   Ergänzend oder wenn `gh` nicht geht: `git log --merges --first-parent origin/main --since="<Zeitpunkt>" --format='%H %cI %s'`.
3. Stand am Zeitpunkt: `BASE=$(git rev-list -1 --first-parent --before="<Zeitpunkt>" origin/main)`.
4. Dokumente vergleichen:
   - `git diff $BASE origin/main -- docs/DECISIONS.md` – neue und geänderte Entscheidungen (Nummern).
   - `git diff $BASE origin/main -- docs/handover-index.md` – neue Absätze unter „Was live ist“, geänderte Punkte
     unter „Was offen ist“.
   - Neue Handy-Prüfungen: in den Beschreibungen der gemergten PRs der Abschnitt „## Handy-Prüfungen“ (Nummer und
     Titel). Bei PRs vor dem 23.12.2026 stattdessen die neuen Punkte in `docs/handover-index.md` unter „Auf dem Handy
     prüfen“ (Nummer und Frage).
   - Bei Bedarf `docs/feedback.md` (welche F-Nummern erledigt sind).
   - `git diff --stat $BASE origin/main` für einen Blick, ob App-Code (`apps/`, `packages/`) betroffen ist.
5. Gibt es seit dem Zeitpunkt keinen Merge, das kurz sagen und aufhören.

Nur gemergte Änderungen in `main` zählen. Offene PRs höchstens am Ende in einem Satz erwähnen („In Arbeit,
noch nicht in der App: …“).

## 3. Antwort schreiben

Sprache und Ton wie in `CLAUDE.md`:

- Deutsch, Anrede „du“, sachlich und kurz, wie eine Notiz unter zwei Leuten.
- Keine Ausrufezeichen, keine Werbesprache, keine Füllwörter („ganz einfach“, „endlich“).
- Keine Fachwörter: kein PR, Merge, Commit, Branch, Komponente, Parser, Sync-Adapter, Worker, JSON. Sag,
  was man in der App sieht oder anders macht. Statt „Worker“ etwa „Import-Dienst“, statt „Sync“ ist
  „Abgleich zwischen den Handys“ oder das Wort aus der App („Sync“) in Ordnung.
- App-Namen immer genau „reciP“ schreiben.
- Je Änderung ein, zwei Sätze. Behobene Fehler als solche nennen („Behoben: …“).

Gliederung (nur Bereiche mit Änderungen, Reihenfolge so):

1. **Startseite und Suche**
2. **Rezept und Kochmodus**
3. **Editor und Zutaten**
4. **Einkaufsliste**
5. **Import**
6. **Mehr und Einstellungen**
7. **Im Hintergrund** – nur was man spürt (schneller, Sync zuverlässiger, weniger Speicher).

Rein interne Änderungen (Tests, Doku, Aufräumen im Code) höchstens in einem Satz am Ende.

Zum Schluss:

- **Neu zum Prüfen auf dem Handy:** jeder neue Prüfpunkt (Quelle siehe Abschnitt 2) mit Nummer und
  Kurztitel (eine Zeile je Punkt). Keine neuen Punkte: weglassen.
- Hat sich App-Code geändert: Hinweis, dass beide Handys reciP einmal neu laden sollten (App schließen
  und wieder öffnen; der App-Stand steht unten auf „Einstellungen“).
- Optional ein Satz, ob es die Zusammenfassung auch als Seite zum Teilen geben soll – nur anbieten,
  wenn im Chat ein Werkzeug zum Veröffentlichen von Seiten (Artifacts) da ist, und erst auf Nachfrage
  veröffentlichen.

Keine Entscheidungsnummern, PR-Nummern oder Dateinamen im Text, außer der Nutzer fragt danach. Die
Prüfpunkt-Nummern gehören dazu, weil der Nutzer sie auf der Seite „reciP prüfen“ abhakt.
