# Stand

Diese Datei wird während der Runde sofort gepflegt, Erledigtes fliegt raus (Einzelheiten stehen in
[`DECISIONS.md`](DECISIONS.md) und [`feedback.md`](feedback.md)). Höchstens rund 200 Zeilen, damit jeder neue Chat
sie ganz liest. Die Regeln zu Aufteilung, Freigaben, Prüfen, Nacharbeit, Modell und Auswertung stehen in
[`CLAUDE.md`](../CLAUDE.md) unter „Working agreement“. Was live ist, steht in [`handover-index.md`](handover-index.md).

## So startet ein Runden-Chat

Der Nutzer tippt in einem neuen Chat `/round`.

1. `CLAUDE.md` und diese Datei lesen, `git fetch`, offene PRs ansehen, Prüfseite auslesen.
2. Dem Nutzer in fünf Sätzen sagen, was gilt und was offen ist.
3. Fehler von der Prüfseite zuerst. Wünsche erst, wenn höchstens 20 Prüfungen offen sind.

## So endet er

1. Diese Datei aktualisieren.
2. Neue Prüfungen auf die Seite schreiben.
3. Paket-Chats archivieren, vorher prüfen, dass nichts Ungepushtes da ist.
4. Zeile in der Rundentabelle ergänzen.
5. Dem Nutzer sagen, dass der Chat archiviert werden kann.

Änderungen an dieser Datei gehen wie alles über Branch und PR. Der Runden-Chat darf dafür selbst einen kleinen Doku-PR
anlegen. Reine Änderungen an der Stand-Datei darf der Runden-Chat ohne Rückfrage übernehmen: Der PR ändert nur
`docs/status.md`, die Testläufe sind grün, nichts Privates steht darin.

## Runden

| Runde | Datum | Pakete | Wie oft musste der Nutzer schon Entschiedenes wiederholen | Offene Prüfungen am Ende |
|---|---|---|---|---|
| 1 | 23.12.2026 | 57, 58, Aufräumen auf GitHub | 1 (Regel zu höchstens 20 offenen Prüfungen) | 122 |
| 2 | | | | |

Nach Runde 2 den Nutzer an die Auswertung der Retro erinnern. Vergleichstabelle und fertiger Auftrag stehen im privaten
Retro-Bericht (Titel: „reciP: Retro“), Abschnitt „Auswertung nach zwei Runden“.

## Entscheidungen der laufenden Runde

Sofort mit Begründung eintragen. Was in `DECISIONS.md` steht, hier wieder entfernen.

- Noch keine.

## Als Nächstes (gefundene Fehler)

- Paket 59 (F71, Nr. 289) und Paket 60 (F72, Nr. 290) sind in der App. Die Prüfpunkte 186 und 187 stehen
  auf der Prüfseite, der Nutzer prüft sie.
- Beim Ändern der Portionen bleiben Teilmengen ohne Zutatennamen stehen („in 120 g Streifen und 80 g Blattspitzen
  trennen“, Nr. 289).
- Kochmodus, sehr selten: Steht vor der Überschrift ein Nebensatz („Während …, für Pasta und Gemüse Salzwasser aufkochen“), kann
  die Zutat der Überschrift in zwei Schritten stehen. Bei englischen Überschriften mit „and“ gilt Nr. 289 nicht.
- Sonst keine bestätigten. Prüfpunkt 21 (Teilen, Paket 57) und 90 (Wischen, Paket 58) sind korrigiert und in der App, der Nutzer
  prüft sie erneut. Die Texte auf der Prüfseite sind erneuert, das alte Ergebnis `fail` steht dort bis dahin noch.
- Beim Lesen des Codes aufgefallen, nicht nachgestellt: Auf einem beschäftigten Handy könnte ein Doppeltipp einen Haken
  wieder wegnehmen (`guardTap` misst die Verarbeitung statt den Tipp). Wird ein Eintrag gelöscht, während sein Haken noch
  gespeichert wird, könnte er zurückkommen.

## Wünsche für die nächste Runde

- Einkaufsliste: Nach dem Hinzufügen über das Plus soll der Cursor wieder im Textfeld stehen, damit man gleich
  weitertippen kann. Mit Enter geht es schon (Anmerkung zu Punkt 89).
- Die Hilfe zur Einrichtung des Syncs verweist auf `SETUP.md`, das findet in der App niemand (Anmerkung zu Punkt 22).

## Handy-Prüfungen

Die Liste liegt auf einer privaten Artifact-Seite des Nutzers mit dem Titel „reciP prüfen“ (in der Artefakt-Liste des
Kontos nach dem Titel suchen, kein Link hier).

- **Aufbau:** Die Texte stehen in der Datei `checks.json` mit den Feldern `id` (Nummer), `area` (Bereich), `title`,
  `text`. Einträge mit `ref: true` sind nur Texte zum Nachschlagen und keine Prüfung (0 und 28).
- **Ergebnisse:** Datenbank der Seite, Sammlung `results`, Dokument-id = Prüfnummer, Felder `status` (`ok` oder `fail`),
  `note`, `title`, `at`. Sie stehen nur auf der Seite, nicht doppelt hier.
- **Offen** ist, was in `checks.json` steht, kein `ref` ist und kein Ergebnis `ok` hat. Anmerkungen auch bei `ok` lesen.
  Nach einem Fix muss ein `fail` neu geprüft werden.
- **Neue Prüfungen** schreibt der Runden-Chat auf die Seite. Der Paket-Chat liefert die Texte in seiner Zusammenfassung,
  Nummer und Titel stehen in der PR-Beschreibung unter „## Handy-Prüfungen“. Vor dem Veröffentlichen die aktuelle Datei
  von der Seite holen, nur ergänzen, Ergebnisse nie löschen.
- **Form:** Titel „<Ort>: <Frage>?“, nummerierte Schritte mit den echten Knopfnamen, dann „Passt, wenn: …“. Aus sich
  heraus verständlich. Zusammengehöriges hintereinander: große Schrift in einem Block (zuerst die Schritte mit normaler
  Schrift, dazwischen nicht zurückstellen), hell und dunkel, zwei Handys, iPhone. Voraussetzungen zuerst. Viele
  Prüfungen nutzen das Testrezept (Aufgabe 0).

Besonderheiten:

- 2: am 22.12. nicht bestanden (Anleitungstext lief über den Rand), nach Paket 49 erneut prüfen, zusammen mit 176.
- 36 und 74: nur große Schrift offen. 54: ganz offen.
- 41, 49, 60, 87: Der Teil mit großer Schrift ist offen. Auf der Seite haben sie noch kein Ergebnis.
- 38: ersetzt durch 126.
- 122: Der Umbruch langer Titel sah etwas seltsam aus, wurde aber akzeptiert. Paket 49 hat den Umbruch geändert, erneut
  ansehen.

Stand 24.12.2026: 13 Ergebnisse „ok“, 2 „fail“, 137 Prüfungen insgesamt auf der Seite.

## Paket beauftragen und übernehmen

**Auftrag:** Rolle und Empfänger, zu lesende Dateien, eigener Branch `claude/<thema>-<Zeitstempel>`, reservierte Nummern,
Entscheidungen des Nutzers, was sich nicht ändern darf, Tests, Text für `DECISIONS.md` mit abgelehnten Alternativen,
Absatz unter „Was live ist“ in `handover-index.md`, Texte für neue Handy-Prüfungen, Eintrag „Neu in reciP“ bei sichtbaren
Änderungen.

**Paket-Chat:** nach jedem Schritt pushen, `main` hereinholen, kein Rebase und kein Force-Push. `pnpm check`, `pnpm e2e`
(mit `--trace off`) und `pnpm check:privacy` grün. Kein PR, kein Merge.

**Übernahme durch den Runden-Chat:**

1. `git fetch`, Konfliktprobe mit `git merge-tree`, Diff lesen und auf Privates prüfen, `/code-review`.
2. PR per `gh api`, Beschreibung Deutsch mit `## Änderungen`, `## Tests`, `## Handy-Prüfungen`.
3. Auf alle vier Testläufe warten (check und e2e, je für push und pull_request), dann Merge-Commit.
4. Den Lauf von `deploy-pages.yml` prüfen, erst dann „ist in der App“ sagen.

Schlägt ein Testlauf fehl, die Ursache klären. Ohne Klärung neu starten nur beim bekannten Wackler U16 in
`import.spec.ts`. Branches kann ein Cloud-Chat nicht löschen. Der Schalter „Automatically delete head branches“ auf
GitHub ist an (Stand 23.12.2026), übernommene Branches verschwinden von selbst.

## Feste Vorgaben des Nutzers

- Die Standardschrift bleibt unverändert, bei 200 % läuft nichts über (F45).
- Die Einkaufsliste springt nicht, weder beim Sync noch beim Abhaken (F37, F56).
- Kein fest gemerkter Laden je Zutat (F42).
- Einkaufsliste: Tippen hakt ab, langes Drücken öffnet, Wischen löscht (F38).
- Die Bio-Frucht steht direkt über der normalen (F52).
- Beim Verlassen eines Imports weiter fragen (F47).
- „Mehr“ passt ohne Scrollen (Nr. 174–176 und 258).
- Im Kochmodus nicht raten, nur bei klarem Hinweis zuordnen (F65). Keine neuen Erkennungsregeln auf Verdacht.
- Import aus dem KI-Chat: Die Mengen stehen im Schritt (F69).

## Umgang mit dem Nutzer

- Deutsch, „du“, kurz, keine unerklärten Fachwörter. Der Nutzer programmiert nicht. Zwei Personen nutzen die App.
- Fragen als Kacheln, Empfehlung zuerst, alles Nötige in der Kachel, bei Aussehen mit Vorschau.
- Nie zweimal dasselbe fragen, vorher diese Datei und die Entscheidungen lesen.
- Kommen mehrere Punkte nacheinander, erst sammeln, dann Fragen und Plan.
- Bei langer Arbeit kurz Bescheid geben, Unsicheres offen sagen, Belegtes und Vermutung trennen.
- Keine wiederholten Neuinstallationen verlangen. Neue Ansichten zuerst als Entwurf zeigen.
- Geräte: Pixel 9 (412 px breit, installierte App) und ein iPhone.
- Bewährt: vor dem Plan nachstellen und messen, bei Standardschrift mit `main` vergleichen.

## Wartet auf den Nutzer (nicht drängen)

- Das Rezept aus F68 einmal bearbeiten und speichern, damit der Name stimmt.
- Den Prompt für den KI-Chat vor dem nächsten Import neu kopieren (F69, F72).
- Rückmeldung vom iPhone zu „Foto einfügen“ (F41, Prüfpunkte 110–112).
- Denselben Screenshot noch einmal importieren (F46, Punkte 11 und 124).
- Melden, falls beim KptnCook-Import mehr fehlt als Salz, Pfeffer, Öl, Wasser, oder falls der Editor einfriert.
- Gerichtarten älterer Importe durchsehen.
- Echte Bilder für kleine Brüche, helle Titel und Kochbuchseiten (Einzelheiten: `handover-index.md`, „Was offen ist“).

## Bekannt, ohne Auftrag

- Einkaufsliste: Löschen allein durch weites Wischen ist nicht gebaut. Das würde die Bedienung ändern und wäre eine
  Entscheidung des Nutzers (Nr. 287).
- Mehrzahl (Nr. 283): Einheit im Dativ („mit 2 Zweigen Rosmarin“), Adjektiv vor Einheit („1 große Dose“), „1 Eier“ auf
  der Einkaufsliste bei halben Portionen, „1 Möhren von 3“ bei unveränderten Portionen, „3 frische, feste Tomaten“ wird
  falsch zerlegt.
- Schrift 200 %: Im Editor bei „Fotos zu den Schritten“ haben Zeilen ohne Foto nur 16–32 px für Text. Der Kreis um den
  Haken ist bei schmaler Zeile und 360 px eng. Platzhalter im Suchfeld und Sync-Plakette sind gekürzt, der Einfüge-Kasten
  im Editor ist hoch (beides nach Paket 49 und 50 nicht neu geprüft).
- Kochmodus: „bei Bedarf“ und „optional“ zeigen die ganze Menge, entschieden ist nur „etwas“, „ein wenig“, „ein bisschen“
  (Nr. 280).
- Einkaufsliste: Einträge ohne `createdAt` stehen am Ende ihrer Gruppe (Nr. 256).
- Die Fehlermeldung der Texterkennung beim allerersten Laden ohne Internet ist ungeprüft.
- Regel aus F58 (Zahl ohne Einheit hinter großgeschriebenem Wort): Das Angebot, sie zurückzunehmen, blieb unbeantwortet.
- Tests: U16 in `import.spec.ts` wackelt unter Last. `layout.spec.ts` (U21) hatte einmal eine Zeitüberschreitung, Ursache
  unklar.
- Code: `step-amounts.ts` (771 Zeilen) vor der nächsten größeren Änderung aufteilen.
- Idee: Der KI-Chat liefert die Zutaten je Schritt als eigenes Datenfeld.

## Zurückgestellt oder abgelehnt

- **Zurückgestellt:** F17 (KptnCook-Mengen je Schritt). Andere Datenablage, Anmeldung, eigene Adresse, App-Stores
  („im Moment nicht“).
- **Abgelehnt:** Läden-Reiter sofort umsortieren (springt beim Abhaken). „Ohne Laden“ an fester Stelle. Farbkarten zu
  zweit. Bei unklarem Abschnitt die Mengen zusammenzählen. Hinweistext zu F43. Kennzeichnung KI-geschätzter Zeiten (F50).
  „Zeit“ unter „Angaben ergänzen“ (F57). Eigener Prüf-Chat und stündliche Kontrollen (wecken wieder lange Chats).

## Nächste freie Nummern

Entscheidung 291 (199 bleibt frei), Paket 61, Rückmeldung F73, Prüfpunkt 188.
