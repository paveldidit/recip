# Übergabe: Gesamtüberblick (Stand 12.12.2026, abends)

Diese Datei sagt, was live ist, was offen ist und wo die Einzelheiten stehen. Sie ist der Einstieg für
einen neuen Chat. Die Einzelübergaben stehen daneben:

| Datei | Inhalt |
|---|---|
| [`handover-bugs.md`](handover-bugs.md) | Feedback-Runde 1 (`feedback.md`, Einträge 1–8): Stand je Punkt, Reste, Prüfliste fürs Handy. |
| [`handover-changes.md`](handover-changes.md) | Usability-Test (`usability-test-2026-12.md`, U1–U47 und Abschnitt 3): Stand je Punkt, Stolperstellen, Prüfliste. |
| [`handover-2026-12.md`](handover-2026-12.md) | Ältere Gesamtübergabe. Teile sind überholt, offene Entscheidungen dort noch gültig. Zum Schluss aufräumen. |
| [`feedback.md`](feedback.md) | Rückmeldungen vom Handy mit Status. |
| [`usability-test-2026-12.md`](usability-test-2026-12.md) | Befundliste U1–U47. |
| [`DECISIONS.md`](DECISIONS.md) | Alle Entscheidungen. Nächste freie Nummer: 204 (199 frei). |

## Was live ist

- Alle Rückmeldungen und der Usability-Test bis U10 sowie U29 (PR #6, #8, #9).
- Feedback-Runde 1: Kochmodus, Katalog (Mus, Pasten), „Menge geraten“, Titel im Screenshot-Import,
  Zuschnitt, Kamera-Knopf, Startseite mit direkten Knöpfen, Menüleiste bei offener Tastatur,
  Balkenfarbe (PR #10, #11).
- U11–U19, U21–U28, U30–U33 (Reste-Seite, Import, Zutaten, Editor, Layout für große Schrift,
  Sync-Fehlerblatt, untere Leiste mit Wörtern, „du“ in allen Texten) (PR #12).
- Rückmeldungen aus dem Sammel-Chat vom 12.12.2026: Startseite ohne die Kacheln „Überrasch mich“ und
  „Was muss weg?“, gleiche Knöpfe „Rezept erstellen“ (Stift) und „Rezept importieren“ (Plus), Löschen im
  Auswahlmodus, Zähler der Import-Warteschlange nur während des Imports (PR #17, Nr. 120–122).
- KptnCook-Import (Paket A, PR #19, Nr. 130–139) und Schrittfotos (Paket B, PR #20, Nr. 140–145).
- Usability-Test Paket 5 (PR #23, Nr. 146–165).
- Auswahlmodus, F11 und F12 vom 13.12.2026 (Paket 7, PR #31, Nr. 194–195): Auswahlkreis als eigene Spalte links, im Raster
  rund auf dem Foto; gesperrte Knöpfe deckend grau, Leiste unten mit deckendem Hintergrund.
- Zutaten zuordnen und erkennen, F14–F16 vom 13.12.2026 (Paket 9, PR #32, Nr. 200–203):
  Eine neue Zutat aus „Zutat zuordnen“ heißt wie das Suchwort, der Zeilenname wird ihr Synonym („Currypaste“ mit „rote
  Currypaste“). Nach dem Zuordnen oder Anlegen öffnet „Im Katalog bearbeiten“ im Hinweis den Bearbeiten-Dialog des
  Zutatenkatalogs. Namen mit Bindestrich („Shiitake-Pilze“) werden im Katalog, in der Suche und im Kochmodus erkannt. Neu im
  Katalog: Currypaste und Portobello (eigene Zutat, nicht Champignon). „1 kl. Bund Koriander“ ergibt 1 Bund, Notiz „klein“.

## Fertig, aber noch nicht in `main`

- **Mengen im Schritt** auf `claude/step-amounts-1797078255` (Nr. 166–167): Nennt ein Schritt eine Menge
  bei der Zutat („2 EL Öl erhitzen“, Liste 5 EL), zeigt der Kochmodus unter „Dafür brauchst du“ „2 EL“ und
  klein „von 5 EL“. „Die Hälfte der …“ und „das restliche …“ werden ausgerechnet, wenn es eindeutig ist.
  Die Mengen im Schritt-Text gehen jetzt mit den Portionen mit (Kochmodus und Rezeptansicht).
  Offen: Zahlwörter („zwei Eier“), „ein Drittel“, „Öl, 2 EL“ ohne Klammer. PR nur auf Wunsch der Nutzer.
- **Startseite, Feedback vom 13.12.2026 (Paket 1)** auf `claude/home-views-1797155878` (Nr. 168–171): Die Kopfzeile hat wieder
  reine Symbol-Knöpfe ohne Wörter. Im Auswahlmodus gibt es „Alle auswählen“ (wählt die sichtbaren Rezepte
  nach Suche und Filtern) und „Auswahl beenden“ als X links vom Zähler. Der Ansicht-Knopf wechselt reihum
  zwischen Raster, Liste, Kompakt und Nur Text; die Wahl bleibt gespeichert.
- **Link und Screenshots als ein Import** (Paket 3, Feedback vom 13.12.2026) auf `claude/link-screenshots-1797155883`
  (Nr. 177–181): Auf der Link-Seite gibt es „Screenshots hinzufügen“, bei KptnCook-Links gleich offen. Mit
  Screenshots wird der Link geladen, ohne zu speichern, der Text der Screenshots erkannt und vor dem Speichern
  „Zeilen zuordnen“ gezeigt (Link-Schritte grau und gesperrt). Neue Schritte werden angehängt, schon vorhandene
  übersprungen. Statt „Schritte unvollständig“ steht dann „Aus Bildern erkannt – Text prüfen“. Geteilte
  KptnCook-Links starten nicht mehr von selbst. Offen: mit echten Screenshots prüfen (Prüfliste Punkt 28).
- **Profilbilder und „Mehr“, Paket 2 vom 13.12.2026** auf `claude/more-avatars-1797157004` (Nr. 172–176):
  Profilbilder nur auf diesem Handy (Einstellungen → Profil → „Profilbilder“, Zuschnitt 1:1), angezeigt in
  „Mehr“, in der Begrüßung, bei „von …“ in der Einkaufsliste und bei den Bewertungen. „Mehr“ nach Entwurf D:
  Kopf mit Sync-Stand („vor 5 Min.“) und Profilbild, Zahlenleiste, Karten mit farbigen Symbolen, Plakette bei
  „Neu importiert“, Einstellungen und Hilfe als halbe Karten, unten „Zuletzt gesichert am …“.

- **Darstellung, Feedback vom 13.12.2026 (F8, F9)** auf `claude/header-hero-1797159341` (Nr. 182–183): Der Seitentitel
  steht mittig neben dem Zurück-Pfeil, auch mit großer Systemschrift. Das Rezeptfoto geht von Kante zu Kante und oben bis
  unter die Statusleiste, unten abgerundet; die Knöpfe darauf haben einen leichten dunklen Verlauf, Schatten und Rand.
- **Angefangene Imports (F10, Feedback vom 13.12.2026)** auf `claude/import-drafts-1797159295` (Nr. 184–188): Sobald
  auf der Link-Seite oder im Screenshot-Import ein Bild gewählt ist, steht der Knopf in einer festen Leiste unten
  („Link und 2 Screenshots importieren“ bzw. „Text erkennen“), und die Menüleiste ist weg. Link und Bilder bleiben
  bis zu 7 Tage auf dem Handy (lokale Tabelle `importDrafts`, kein Sync, keine Sicherung) und sind beim nächsten
  Öffnen wieder da („Angefangener Import“, „Verwerfen“). Lief die Texterkennung, startet sie dann neu. Zurück-Pfeil
  und Zurück-Taste fragen „Import verwerfen?“ mit „Behalten“ und „Verwerfen“.

- **KptnCook-Fotos (F7, Feedback vom 13.12.2026)** auf `claude/kptn-photos-1797161140` (Nr. 189–193): Fotos aus Screenshots
  gehören zu dem Schritt, dessen Text direkt darunter beginnt; dafür liefert die Texterkennung jetzt Positionen. Musterflächen
  (Schritt ohne Foto) und unscharfe Bänder zählen nicht als Foto. Ohne sicheren Treffer bekommt ein Schritt kein Foto. Die
  fehlende erste Zeile von Schritt 6 kam vom Zusammenfügen der beiden Screenshots und ist behoben. Mit den Screenshots der
  Nutzer lokal geprüft: Schritte 4–9 vollständig, Fotos 4, 5, 7, 8, 9 richtig, Schritt 6 ohne Foto. Die Screenshots liegen nicht im Repository.

- **Doppelter Import (F13, Feedback vom 13.12.2026)** auf `claude/import-duplicates-1797180889` (Nr. 196–198): Gewarnt wird nur,
  wenn das Rezept schon fertig in den Rezepten ist. Die Warnung „Schon in deinen Rezepten“ steht oben unter dem Link-Feld, vor der
  Texterkennung, mit „Überschreiben“ und „Verwerfen“. Überschreiben behält die Rezept-ID (Bewertungen, Favorit, Sammlungen bleiben)
  und legt das Rezept wieder unter „Neu importiert“. Einen Entwurf (unter „Neu importiert“ oder „Schritte unvollständig“) ersetzt
  der neue Import ohne Frage. Bei KptnCook vergleicht die App die Rezept-ID der geladenen Seite statt des Kurzlinks. Gilt auch für
  den Screenshot-Import (Titel) und die Warteschlange für Links.

- **Umbau-Paket A** auf `claude/fix-u16-settings-1797187023` (Nr. 204–205): Verlässt man den Link-Import, während er lädt,
  springt die App beim Ende nicht mehr in den Editor, auch wenn die nächste Seite noch lädt (U16, Ursache belegt). Profile und
  Küchen behalten beim Speichern Felder, die eine neuere Version der App ergänzt hat.
- **Umbau Rezept-Editor (Paket C, R4)** auf `claude/recipe-form-lib-1797187023` (Nr. 208): Die Formular-Logik des Editors
  (Startwerte, Prüfen, Entwurf beim Speichern, Schrittfotos, Eingabe für „Mit KI aufräumen“) liegt jetzt mit Tests in
  `features/recipes/lib/recipe-form.ts`. Für die Nutzer ändert sich nichts.
- **Umbau-Paket B (R2, R3)** auf `claude/import-refactor-1797192100` (Nr. 206–207): Screenshot-Import und Link mit Screenshots
  nutzen einen gemeinsamen Ablauf für die Texterkennung und dieselbe Fortschrittsanzeige. Die Formular-Logik des Screenshot-Imports
  liegt mit Tests in `features/import/lib/screenshot-form.ts`, die Duplikatprüfung in `saveScreenshotRecipe`. Für die Nutzer ändert sich nichts.

## Was offen ist

1. **Paket 5 ist gemergt (PR #23).** Als Nächstes den Knopf „Rezept auf Deutsch übersetzen“ mit KI bauen (gewünscht, Nr. 152).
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
4. **`docs/secrets-and-privacy.md`:** spricht noch mit „ihr“ an (README und SETUP sind umgestellt).
5. **Aufräumen:** `handover-2026-12.md` überarbeiten. Die offenen Fragen dort sind alle beantwortet (Nr. 152).
6. **KptnCook-Import (Paket A, PR #19 in `main`):** Texterkennung repariert mehr Lesefehler (Nr. 130).
   Einzelne KptnCook-Links gehen an den Import-Dienst (Nr. 131–133). Prüfwerkzeug unter Einstellungen →
   Import-Dienst → „Aufbau einer Rezeptseite prüfen“ (Nr. 134). Die geteilte Seite enthält ein JSON-LD-Rezept
   mit Zutaten und Schritten samt Fotos, das der Import liest (Nr. 135). Die Seite zeigt nur die ersten
   Schritte; solche Rezepte tragen unter „Neu importiert“ den Hinweis „Schritte unvollständig“ (Nr. 136). Die
   fehlenden Schritte lassen sich jetzt gleich beim Link-Import aus Screenshots anhängen (Nr. 177–181, noch nicht in `main`).
   Entscheidungsnummern 130–139 gehören zu Paket A.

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

**Startseite und Warteschlange (PR #17)**

- [ ] 14. Startseite: Oben rechts stehen Ansicht, Stift („Rezept erstellen“) und Plus („Rezept importieren“),
  die beiden letzten in derselben Farbe. Die Kacheln „Überrasch mich“ und „Was muss weg?“ sind weg. (Nr. 120)
- [ ] 15. Auswahlmodus: Zwei Rezepte auswählen, auf den roten Mülleimer tippen. Kommt die Rückfrage, endet
  danach die Auswahl, und holt „Rückgängig“ beide zurück? Passt die Leiste in eine Zeile, auch mit großer
  Systemschrift? (Nr. 121)
- [ ] 16. Mehrere Links importieren: Während des Imports steht „x von y fertig“, danach das Ergebnis
  („2 importiert · 1 zu prüfen“) mit „Zum Posteingang“. Ein einzelner Link zeigt keinen Zähler. (Nr. 122)

**Paket 5 (PR #23)**

- [ ] 17. Rezeptseite: „Bearbeiten“ unter dem Titel, unter dem Einkaufskorb steht „Einkaufsliste“. (Nr. 146)
- [ ] 18. iPhone mit Stummschalter: Klingelt ein abgelaufener Timer, und wiederholt er sich? (Nr. 153)
- [ ] 19. iPhone: Langes Drücken auf ein Rezept startet die Auswahl, kein Safari-Menü. (Nr. 164)
- [ ] 20. Einkaufsliste mit Sync: Wolken-Symbol bei neuen Einträgen, nach dem Sync weg; „von …“ bei Einträgen
  vom anderen Handy; Überschriften nach Kategorie. (Nr. 149, 162)
- [ ] 21. Einstellungen → Daten sichern → „Daten exportieren“: Wo liegt die Datei, klappt „Datei teilen“? (Nr. 160)
- [ ] 22. Mehr → Hilfe: Stimmt alles, fehlt etwas? (Nr. 159)

**Mengen im Schritt (erst nach dem Merge)**

- [ ] 23. Kochmodus bei einem Rezept, dessen Schritt nur einen Teil einer Zutat nennt (z. B. KptnCook):
  Steht unter „Dafür brauchst du“ die Menge aus dem Schritt mit „von …“? Portionen ändern: Gehen Text und
  Anzeige gemeinsam mit? Falsch erkannte Zahlen bitte mit dem Schritt-Text notieren. (Nr. 166, 167)

**Startseite, Paket 1 vom 13.12.2026 (erst nach dem Merge)**

- [ ] 24. Kopfzeile der Startseite auf einem schmalen Handy (360 px) und mit größter Systemschrift: Drei
  Symbol-Knöpfe ohne Wörter, Begrüßung und reciP daneben lesbar, nichts über dem Rand? (Nr. 168)
- [ ] 25. Ansicht-Knopf viermal tippen: Raster, Liste, Kompakt, Nur Text. App schließen und neu öffnen: Ist die
  letzte Ansicht noch da? Stern und langes Drücken funktionieren in jeder Ansicht. (Nr. 170)
- [ ] 26. „Nur Text“ mit größter Systemschrift: Sind Titel und Zeit lesbar, und trifft man die Zeilen sicher? (Nr. 170)
- [ ] 27. Auswahlmodus mit größter Systemschrift: X, Zähler und „Alle auswählen“ ohne Überlappung (darf zweizeilig
  werden). Suche eingeben, „Alle auswählen“: Werden nur die gefundenen Rezepte ausgewählt? (Nr. 169, 171)

**Link und Screenshots (erst nach dem Merge)**

- [ ] 28. Echten KptnCook-Link teilen oder einfügen. Der Bereich „Screenshots hinzufügen“ ist offen, der Import
  startet nicht von selbst. 2–3 Screenshots der fehlenden Schritte hinzufügen (ruhig mit dem letzten Schritt
  der Seite am Anfang), „Importieren“. Unter „Zeilen zuordnen“ stehen die Link-Schritte grau oben, Zutatenzeilen
  auf „Ignorieren“. Unter „Neue Schritte“: Ist die Reihenfolge richtig, und steht kein Schritt doppelt? Nach dem
  Speichern im Editor prüfen: alle Schritte da, Fotos der ersten Schritte noch an ihrem Platz, Hinweis
  „Aus Bildern erkannt – Text prüfen“ statt „Schritte unvollständig“. Doppelte oder fehlende Schritte bitte mit
  dem Text notieren. (Nr. 177–181)

**Profilbilder und „Mehr“, Paket 2 vom 13.12.2026 (erst nach dem Merge)**

- [ ] 29. Installierte App: Einstellungen → Profil → „Foto aufnehmen“ öffnet die Frontkamera, „Bild wählen“ die
  Galerie (auf dem iPhone bietet die Auswahl auch die Kamera an). Rahmen verschieben, „Bild übernehmen“: Ist das
  Bild in „Mehr“ oben rechts und in der Begrüßung der Startseite? (Nr. 172)
- [ ] 30. Zweites Handy nach dem Sync: Das Bild vom ersten Handy erscheint dort nicht, auch nicht nach
  „Daten importieren“ einer Sicherung. Dort kann man eigene Bilder setzen. (Nr. 172)
- [ ] 31. „Mehr“ auf dem Pixel 9 und dem iPhone: Alles ohne Scrollen sichtbar, auch „Zuletzt gesichert am …“
  über der Leiste? Plakette bei „Neu importiert“, wenn ein Rezept wartet? (Nr. 174–176)
- [ ] 32. „Mehr“ mit größter Systemschrift: Brechen die halben Karten Einstellungen und Hilfe sauber um, und
  stehen Sync-Stand und Profilbild lesbar unter dem Titel? (Nr. 173, 175)
- [ ] 33. Farben der runden Symbole in allen Farbschemata hell und dunkel ansehen: Wirkt etwas zu blass oder
  zu grell? (Nr. 175)

**Darstellung, F8 und F9 vom 13.12.2026 (erst nach dem Merge)**

- [ ] 34. Größte Systemschrift: „Per Link importieren“, Einstellungen, eine Einstellungs-Unterseite und „Zuletzt gelöscht“
  öffnen. Steht die erste Titelzeile mittig neben dem Zurück-Pfeil, und laufen lange Titel sauber in die nächste
  Zeile? (Nr. 182)
- [ ] 35. Rezept mit Foto und eins ohne Foto öffnen, einmal in der installierten App und einmal im Browser-Tab: Geht das
  Foto bis an die Ränder und oben bis unter die Statusleiste? Sind Zurück, Stern, Teilen und „Weitere Aktionen“ frei
  von der Statusleiste, gut zu sehen und zu treffen, auf hellen und dunklen Fotos und im hellen und dunklen Modus?
  Mit laufendem Timer: Beginnt das Foto unter der Timer-Leiste, und sind die Knöpfe frei? (Nr. 183)

**Angefangene Imports (erst nach dem Merge)**

- [ ] 36. Link-Seite und Screenshot-Import: 2–3 Screenshots hinzufügen. Steht der Knopf unten fest im Bild, ohne
  hochzuscrollen, und ist die Menüleiste weg? Mit größter Systemschrift: Passt der Text auf den Knopf? (Nr. 184)
- [ ] 37. Danach in eine andere App wechseln (gern länger, oder die App ganz schließen) und zurückkommen: Sind Link und
  Screenshots in der richtigen Reihenfolge wieder da, mit „Angefangener Import“? „Verwerfen“ leert die Seite. Während
  der Texterkennung wechseln: Startet die Erkennung beim Zurückkommen neu? (Nr. 185, 186)
- [ ] 38. Mit gewählten Screenshots die Zurück-Taste des Pixel 9 (oder die Wischgeste vom Rand) benutzen: Kommt
  „Import verwerfen?“? „Behalten“ geht zurück, beim nächsten Öffnen ist alles noch da; „Verwerfen“ löscht es. Nach dem
  Speichern eines Rezepts ist der Entwurf weg. (Nr. 187)

**KptnCook-Fotos (erst nach dem Merge)**

- [ ] 39. Dasselbe KptnCook-Rezept wie im Feedback vom 13.12.2026 löschen und neu importieren: Link und die beiden langen Screenshots. Nach dem
  Speichern im Editor prüfen: Hat jeder Schritt 4–9 das Foto, das in KptnCook direkt über seiner Nummer steht, und Schritt 6 keins?
  Fehlt keine Zeile, vor allem am Anfang von Schritt 6? Steht kein Schritt doppelt? Stimmen die Zutaten? Falsche oder
  fehlende Fotos bitte mit der Schrittnummer notieren. (Nr. 189–193)
- [ ] 40. Ein anderes Rezept nur über den Screenshot-Import: Unter „Fotos“ sollten nur echte Fotos stehen, jeweils beim Schritt
  darunter; Flächen ohne Foto oder Ausschnitte mit Text dürfen nicht dabei sein. (Nr. 190, 191)

**Auswahlmodus, Paket 7 vom 13.12.2026 (PR #31)**

- [ ] 41. Startseite, „Auswählen“, alle vier Ansichten durchgehen, einmal mit normaler und einmal mit größter Systemschrift:
  Sind die Kreise rund? In Liste, Kompakt und Nur Text stehen sie links vor der Zeile, im Raster auf dem Foto. Ausgewählt
  ist der Kreis gefüllt. (Nr. 194)
- [ ] 42. Auswahlmodus ohne Auswahl, in Himbeere dunkel und einem hellen Schema: „Zu Sammlung hinzufügen“ und der Mülleimer
  sind grau und deckend, nichts von der Liste scheint durch. Im Editor ein Rezept speichern: Ist „Speichern“ während des
  Speicherns ebenso grau und lesbar? (Nr. 195)

**Zutaten zuordnen und erkennen, F14–F16 (PR #32)**

- [ ] 43. Im Editor eine Zeile mit einer unbekannten Zutat eintippen (etwa „1 Glas rote Fantasiepaste“), „Zuordnen“, im Suchfeld nur
  „Fantasiepaste“ eingeben, „„Fantasiepaste“ als neue Zutat anlegen“, speichern. Nennt der Hinweis beide Namen, und steht in der
  Liste „→ Fantasiepaste“? Im Hinweis „Im Katalog bearbeiten“ tippen: Steht „rote Fantasiepaste“ unter Synonyme? Kategorie oder
  Ernährungsform ändern, speichern, das Rezept speichern und neu öffnen: Ist die Zutat zugeordnet? (Nr. 200, 202)
- [ ] 44. Ein Rezept mit „200 g Shiitake-Pilze“ und „250 g Champignons“ im Editor speichern: Beide Zeilen zugeordnet, Shiitake nicht
  als Champignon? Im Kochmodus nennt ein Schritt „Die Shiitake-Pilze schneiden“ nur die Shiitake. „Portobellos“ landet bei Portobello,
  „rote Currypaste“ bei Currypaste. (Nr. 200, 201)
- [ ] 45. Ein Rezept mit „1 kl. Bund Koriander“ neu importieren (Link oder Screenshot): Menge 1, Einheit Bund, Name Koriander, Notiz
  „klein“? (Nr. 203)

**Doppelter Import, F13 (erst nach dem Merge)**

- [ ] 46. Dasselbe KptnCook-Rezept zweimal aus KptnCook teilen (zwei verschiedene Kurzlinks). Das erste Mal importieren und im
  Editor „Übernehmen“, dann als Favorit markieren, bewerten und in eine Sammlung legen. Das zweite Mal: Steht „Schon in deinen
  Rezepten“ oben direkt unter dem Link-Feld, bevor die Texterkennung startet? „Verwerfen“: nichts ändert sich. Noch einmal teilen,
  „Überschreiben“: Öffnet sich der Editor mit den neuen Schritten, und ist das Rezept danach nur einmal da, weiter Favorit, bewertet
  und in der Sammlung? (Nr. 196–198)
- [ ] 47. Ein Rezept importieren und unter „Neu importiert“ liegen lassen, dann denselben Link noch einmal importieren: Keine
  Warnung, und danach steht es nur einmal unter „Neu importiert“. (Nr. 196)

## So geht es weiter

- Neuer Chat im Repo `recip`. Als Erstes `CLAUDE.md` und diese Datei lesen, dann `git fetch` und prüfen,
  welche PRs offen sind.
- Pro Aufgabe ein eigener Branch von aktuellem `main`. Zwei Chats nie auf demselben Branch.
- Nummern in `DECISIONS.md` vorher abstimmen, wenn mehrere Chats parallel schreiben: Feedback-Runde 84–94,
  Usability-Test 100–119, Sammel-Chat 120–122, Pakete A/B 130–145, Paket 5 146–165, Mengen im Schritt 166–167, Startseite (Paket 1 vom 13.12.) 168–171, Profilbilder und „Mehr“ (Paket 2) 172–176, Link und Screenshots (Paket 3) 177–181, Darstellung (F8, F9) 182–183, Angefangene Imports (F10) 184–188, KptnCook-Fotos (F7) 189–193, Auswahlmodus (Paket 7) 194–195, Doppelter Import (Paket 8, F13) 196–198 (199 frei), Zutaten zuordnen (F14–F16) 200–203, danach ab 204.
- Vor jedem PR `main` in den Branch holen, dann `pnpm check`, `pnpm e2e` und `pnpm check:privacy`.
- PRs legt man nur auf Wunsch an. Gemergt wird nur von den Nutzern.
- Wenn eine Änderung die Bedienung verändert (etwa Knöpfe entfernen), die e2e-Hilfen in
  `apps/web/e2e/helpers.ts` mitziehen und die ganze e2e-Suite laufen lassen, nicht nur einzelne Tests.

## Reste im Repository

Diese Branches sind erledigt und können auf GitHub gelöscht werden: `ccr-feca6903-3f734v`,
`claude/docs-cleanup-1796789035`, `claude/focused-clarke-m5lqs9`, `claude/relaxed-sagan-c6rg09`,
`claude/secrets-overview-1796789213`, `claude/setup-cloudflare-token-179678794730175`,
`claude/worker-deploy-retry-179678860027685`, `claude/usability-u11-u31-179684744431113` (PR #12),
`claude/feedback-home-import-1797063823` (PR #17).
