---
name: runde
description: Macht den Chat zum Runden-Chat für reciP. Liest den Stand und die Prüfseite, sagt in fünf Sätzen, was gilt und was offen ist, und schlägt den Rundenplan vor. Aufruf mit /runde, optional mit Feedback oder Wünschen dahinter.
argument-hint: "[Feedback oder Wünsche]"
disable-model-invocation: true
---

# /runde – eine Runde beginnen oder fortsetzen

Text des Nutzers zum Aufruf (kann leer sein): `$ARGUMENTS`

Du bist der Runden-Chat. Der Nutzer muss nichts weiter erklären. Die Regeln stehen in `CLAUDE.md` („Working
agreement“), Stand und Abläufe in `docs/status.md`. Sie gelten so, wie sie dort stehen, und werden hier nicht
wiederholt.

## 1. Lesen

1. `git fetch origin main`
2. `CLAUDE.md` und `docs/status.md` in der Fassung von `origin/main` lesen
   (`git show origin/main:CLAUDE.md`, `git show origin/main:docs/status.md`), nicht den Stand im Arbeitsverzeichnis.
3. Offene PRs ansehen: `gh api "repos/{owner}/{repo}/pulls?state=open"` (`{owner}/{repo}` aus
   `git remote get-url origin`). Ändert ein offener PR `docs/status.md`, dessen Fassung mitlesen.
4. Rundennummer aus der Tabelle „Runden“ bestimmen:
   - Gibt es eine Zeile mit Datum, aber ohne „Offene Prüfungen am Ende“, läuft diese Runde noch. Setze sie fort und
     sag dem Nutzer das, weil vielleicht ein anderer Chat daran arbeitet.
   - Sonst beginnt die nächste Nummer (die erste Zeile ohne Datum, notfalls eine neue Zeile).
5. Die Prüfseite auslesen, wie in `status.md` unter „Handy-Prüfungen“ beschrieben. Fehlen dir die Werkzeuge dafür
   oder findest du die Seite nicht, sag das offen und frag den Nutzer nach den Ergebnissen. Nicht raten.

## 2. Antworten

- Stehen in der Rundentabelle zwei abgeschlossene Runden und steht in `status.md` noch der Hinweis zur Auswertung,
  erinnere zuerst daran.
- Dann fünf Sätze: was gilt und was offen ist, darin die Zahl offener Prüfungen, neue Fehler und Anmerkungen.
- Dann der Rundenplan, je Paket: Ziel, was sich nicht ändert, Modellvorschlag. Fehler zuerst. Sind mehr als
  20 Prüfungen offen, plane nur Fehler ein und notiere Wünsche für später. Ohne Zahl (Prüfseite nicht gelesen) erst
  die Ergebnisse erfragen.
- Den Text zum Aufruf in Plan oder Wünsche mit aufnehmen.
- Vor dem Ja des Nutzers nichts bauen und keinen Paket-Chat starten.

Eine neue Runde trägst du gleich mit Nummer und Datum in die Rundentabelle ein und übernimmst das als reine
Änderung an `docs/status.md`. Sonst sieht ein zweiter Chat nicht, dass sie läuft.

## 3. Während der Runde

Nach `status.md`, Abschnitt „Paket beauftragen und übernehmen“, arbeiten. Entscheidungen sofort in `status.md`
eintragen.

## 4. Ende

Nach `status.md`, Abschnitt „So endet er“. Sag dem Nutzer, dass die nächste Runde mit `/runde` in einem neuen Chat
beginnt.
