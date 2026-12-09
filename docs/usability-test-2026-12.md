# Übergabe: Usability-Test reciP (Dezember 2026)

## Stand

- **Am Code wurde noch nichts geändert.** Branch `claude/epic-galileo-ucs0c3`, Stand `main` (d81495c), keine Commits.
- Erledigt: Zwei simulierte Personen haben die App per Playwright auf Handy-Größe durchgetestet:
  „Gisela, 71“ (Android, sieht schlecht, keine Fachwörter) und „Jonas, 19“ (iPhone, ungeduldig).
  Das ergab 94 Rohbefunde. Zusammengefasst stehen sie unten, die wichtigsten Behauptungen sind im Code nachgeprüft (✔).
- Getestet wurde lokal (`pnpm dev`, Demo-Daten `#/?seed=demo`), **ohne** echten Sync, Import-Dienst oder echte Texterkennung.

## Offene Entscheidungen für den Auftraggeber

1. **Reihenfolge und Umfang:** Mit den Fehlern 1–10 (Abschnitt 1 unten) anfangen? Eigenes Feedback vom Handy kommt noch dazu.
2. **Gelöschte Rezepte retten:** nur „Rückgängig“ im Toast (einfach) oder zusätzlich ein Papierkorb „Zuletzt gelöscht“ (30 Tage)?
3. **Timer:** global weiterlaufen lassen, mit schwebender Leiste auf allen Seiten (empfohlen), oder nur die Zurück-Taste im Kochmodus abfangen?
4. **Einrichtung:** „Weiter“ bei fehlgeschlagenem Verbindungstest sperren, oder speichern mit klarer Warnung? Soll das zweite Gerät den Namensschritt überspringen?
5. **Untere Leiste mit Text unter den Symbolen?** Das verändert die Optik etwas, wird aber von beiden Personen dringend gewünscht.
6. **Einkaufsliste:** immer den getippten Text behalten (Katalog nur zum Sortieren)? Bei Komma/„und“ in mehrere Einträge aufteilen?
7. **Ernährung:** Wie sollen optionale tierische Zutaten zählen (z. B. „vegetarisch, Schinken optional“)? Unbekannte Zutaten künftig „bitte prüfen“ statt „vegan“?
8. **Suche:** Bei 0 Treffern mit allen Wörtern Hinweis „ähnliche Treffer“ zeigen, oder „vegan“, „schnell“ usw. automatisch als Filter erkennen?
9. **Zielgruppe:** Sind Barrierefreiheits-Punkte (große Schrift, 44-px-Knöpfe, Gisela-Befunde) wichtig für euch zwei, oder eher niedrig priorisieren?

## Todos für den Auftraggeber (auf dem echten Handy prüfen)

- iPhone: Langes Drücken auf ein Rezept (öffnet sich ein Safari-Linkmenü?), Timer-Ton bei Stummschalter, „Einfügen“-Knopf beim Link-Import.
- Läuft reciP auf beiden Handys als **Home-Bildschirm-App**? Sonst kann Safari die Daten löschen.
- Einstellungen → Speicher → „Dauerhaft speichern“: Kommt eine Rückmeldung?
- Texterkennung einmal im WLAN starten (lädt beim ersten Mal Daten nach).

## Nächste Schritte (für die neue Session)

1. Antworten auf die Entscheidungen oben einholen (oder sinnvolle Standards wählen und in `docs/DECISIONS.md` festhalten).
2. Fehler in kleinen Paketen beheben, jeweils mit Test: zuerst Datenverlust und Vertrauen (Nr. 1–7), dann Suche/Reste/Import (Nr. 8–16), dann Zutaten-Erkennung/Layout (Nr. 17–32).
3. Danach die Bedienpunkte (Abschnitt 2), Texte in `apps/web/src/i18n/de/*.ts` vereinheitlichen (du statt ihr, Fachwörter ersetzen).
4. Nach jedem Paket `pnpm check` und `pnpm e2e`, PR auf `main` nur auf Wunsch des Auftraggebers.

---

# reciP: Usability-Test mit zwei simulierten Personen (09.12.2026)

**Gisela, 71:** älteres Android-Handy, sieht schlecht, tippt daneben, kennt keine Fachwörter. Ihre Funde haben die Nummern A1–A47.
**Jonas, 19:** iPhone, ungeduldig, liest nichts, erwartet alles wie bei Instagram oder KptnCook. Seine Funde haben die Nummern J1–J47.

Getestet wurde lokal mit Handy-Emulation in Chromium. Weder Sync noch Import-Dienst noch eure Daten waren angebunden. GitHub-Antworten und der Import-Dienst wurden teils nur simuliert. Die Texterkennung konnte ihre Daten nicht herunterladen.
Zusammen sind es 94 Rohbefunde. Nach dem Zusammenlegen von Doppelten bleiben die Punkte unten.
✔ heißt: von mir im Code nachgeprüft.

---

## 1. Echte Fehler (reproduzierbar), nach Dringlichkeit

| # | Bereich | Fehler | Quelle |
|---|---|---|---|
| 1 | Einrichtung / Sync | Ein fehlgeschlagener Sync-Test wird mit „Weiter“ trotzdem gespeichert, und es erscheint „Sync ist eingerichtet.“. Wer danach zurückgeht und „Erstmal nur auf diesem Gerät“ wählt, behält die kaputte Konfiguration. Die App zeigt dann dauerhaft „Sync-Fehler“ und „Ausstehende Änderungen 37“. Bricht man die Einrichtung ab, startet sie von vorn, die Einstellungen bleiben aber halb gespeichert. | A1, A2, J3, J5 |
| 2 | Einrichtung / Profile | Doppeltipp auf „Weiter“ legt alle Profile doppelt an. Zweimal denselben Namen nimmt die App auch an. Scheitert auf dem zweiten Gerät das erste Laden (U-Bahn, falscher Token), legt es **neue** Profile an. Nach dem Sync gibt es dann 2× Jonas und 2× Lisa. Überzählige Profile lassen sich nicht löschen. | J1, J2, A35 |
| 3 | Kochmodus / Timer | Die Zurück-Taste bzw. Zurück-Wischgeste beendet den Kochmodus **ohne Rückfrage**. Laufende Timer sind dann weg und klingeln nie. Nur das ✕ fragt nach, und auch dabei gehen alle Timer verloren. Timer gibt es nur innerhalb des Kochmodus. | A3, J41, J42 |
| 4 | Löschen | Ein gelöschtes Rezept ist **endgültig weg**: Es gibt kein „Rückgängig“ und keinen Papierkorb. Auch eine ältere Sicherung bringt es nicht zurück („0 Datensätze übernommen“), weil die neuere Lösch-Markierung gewinnt ✔. Mit Sync ist es dann auch auf dem anderen Handy weg. | J27 |
| 5 | Löschen | Eine Notiz verschwindet nach einem Tipp aufs Mülleimer-Symbol sofort, ohne Rückfrage und ohne Rückgängig. Einkaufs-Einträge haben ebenfalls kein Rückgängig. | A8, J35 |
| 6 | Doppeltipps | Ein Doppeltipp auf „X Zutaten hinzufügen“ setzt alles doppelt (oder dreifach) auf die Einkaufsliste, zum Beispiel 405 g Butter statt 135 g. Ein Doppeltipp auf „Heute gekocht“ ergibt zwei Einträge, die man nicht löschen kann. | A5, J29, A21 |
| 7 | Einkaufsliste | Frei getippte Einträge verlieren Wörter: „nudeln n bisschen salz“ wird zu „Salz“, „milch, brot, 🍕“ wird zu „Milch“ ✔. Erkennt die App eine Zutat, ersetzt sie den getippten Text durch deren Namen. Komma oder „und“ teilen den Eintrag nicht auf. | J34 (A widerspricht, laut Code hat J recht) |
| 8 | Ernährung | Optionale und unbekannte Zutaten zählen nicht mit ✔. „Schinken (optional)“ ergibt **„Vegan“**, eine unbekannte Zutat ebenfalls. Das Rezept taucht dann im Vegan-Filter auf. | J33 |
| 9 | Suche | „vegan schnell“ zeigt nicht-vegane Rezepte, weil die Suche bei 0 Treffern still von „alle Wörter“ auf „eines der Wörter“ umschaltet ✔ (bei 1000 Rezepten 503 Treffer). | J19 |
| 10 | Suche | Wortteile werden nicht gefunden: „suppe“ findet „Kürbissuppe“ nicht, „Nudeln“ findet „Spaghetti“ nicht. Ernährungsform, Küche und englische Begriffe („veggie“, „chicken“) sind nicht durchsuchbar. | J18, J20 |
| 11 | Reste | „reis, hähnchen“ ergibt „Keine passende Zutat“, bei „Eier, Zwiebel“ wird nur die letzte Zutat übernommen. Dabei macht der Platzhalter genau so eine Komma-Liste vor. | J38, A16 |
| 12 | Reste | „Hähnchen“ passt nicht zu „Hähnchenbrust“. Folge: „fehlt noch: Hähnchenbrust“, obwohl man Hähnchen hat. Tippfehler („zwibel“, „Kartofeln“) werden nicht erkannt. Die App rät „lockert die Filter“, obwohl gar kein Filter aktiv ist. | J40, J39, A17 |
| 13 | Link-Import | Text mit Link („Schau mal 😍 https://…“) oder „www.…“ ohne https: Ein Tipp auf „Importieren“ bewirkt nichts, oder es erscheint nur eine englische Browser-Meldung „Please enter a URL.“ ✔. Das Feld lässt nur reine Adressen zu und blockiert damit die eingebaute Bereinigung. Dasselbe gilt im Feld für den Import-Dienst. | J9, A18 |
| 14 | Screenshot-Import | Die Fehlermeldung der Texterkennung liegt verdeckt unter der unteren Leiste. Der Nutzer sieht keine Reaktion. | J14 |
| 15 | Screenshot-Import | Die automatische Zuordnung bei Social-Media-Screenshots ist unbrauchbar: „@name · 2 Tage“ wird zum Titel, Likes („12,4K“) werden zum Kochschritt, nummerierte Schritte werden zu Zutaten. | J16 |
| 16 | Link-Import | Wer während des Imports woandershin tippt, wird später ungefragt in den Editor geholt. | J12 |
| 17 | Zutaten-Erkennung | Eine Überschrift ohne Doppelpunkt („Für den Belag“) wird zur Zutat und ist sogar für die Einkaufsliste vorausgewählt. „1/2 Pfund Zucker“ wird zu „Pfund Zucker ½“, weil „Pfund“ als Einheit fehlt. „etwas Puderzucker zum bestäuben“ wird nicht erkannt. | A11, A12, A15 |
| 18 | Portionen | Beim Umrechnen entstehen „1 ½–2 Eier“ und „½ Pck. Backpulver“. Auf der Einkaufsliste landet bei Spannen nur der untere Wert, zum Beispiel „4 ½ Eier“. | A13 |
| 19 | Kochmodus | Bei „Puderzucker bestäuben“ zeigt die Zutatenliste des Schritts „Zucker“, weil schon ein Wortteil als Treffer zählt. | A14 |
| 20 | Bewertung | Ein zweiter Tipp auf denselben Stern löscht die Bewertung kommentarlos ✔. | J28 |
| 21 | Layout | Bei großer Schrift auf einem 360-px-Bildschirm werden Kacheln abgeschnitten, „Jetzt kochen“ und „Speichern“ ragen aus dem Bild. Auf dem iPhone SE laufen bei 2 Timern die Kacheln aus dem Bild, und „Weiter“ rutscht weg. | A26, J44 |
| 22 | Rezeptliste | Nach dem Öffnen eines Rezepts springt die Liste beim Zurückgehen wieder ganz nach oben ✔. | J23 |
| 23 | Editor | Bei „12 Stück“ meldet die App: „Die Portionszahl muss mindestens 1 sein“. Bei „1 Stunde“ kommt nur „Bitte eine Zahl …“. Beide Meldungen führen in die Irre. | A10 |
| 24 | Sync-Plakette | Ein Tipp auf „Sync-Fehler“ startet nur still einen neuen Versuch. Die Ursache steht nur in einem Tooltip, und Tooltips gibt es auf Handys nicht. | A20, J36 |
| 25 | Einkaufsliste | „Abgehakte entfernen“ nennt die falsche Anzahl, weil zusammengefasste Datensätze einzeln gezählt werden. | A25 |
| 26 | Navigation | Nach Bearbeiten und Speichern landet man mit „Zurück“ erneut auf derselben Rezeptseite. | A41 |
| 27 | Sicherung | Alte Fehlermeldungen bleiben stehen. „0 Datensätze übernommen“ klingt nach einem Fehler, obwohl einfach schon alles da ist. | A42 |
| 28 | Speicher | „Dauerhaft speichern“ gibt keine Rückmeldung, und die Warnung bleibt stehen. Auf echten Geräten nicht geprüft. | A9 |
| 29 | Einrichtung | Die Zurück-Geste in der Einrichtung verlässt die App (leere Seite). | J7 |
| 30 | Texte | „Für 1 Portionen“, „1 Sterne“, „1 von 1 Zutaten“ | J30 |
| 31 | Sammlungen | Das Emoji-Feld nimmt beliebigen Text an. Aus „Tanne“ wird „Tann“, das über den Rahmen hinausläuft. | A39 |
| 32 | Nur Entwicklung | `?seed=demo` legt die Demo-Rezepte doppelt an. Eure App ist davon nicht betroffen. | A46, J |

## 2. Bedienung und Verständnis (wichtig)

| # | Thema | Problem | Quelle |
|---|---|---|---|
| 33 | Untere Leiste | Nur Symbole ohne Text. Was die Karotte (Reste) und der Würfel (Zufall) bedeuten, errät niemand. | A6, J25 |
| 34 | Versteckte Aktionen | „Bearbeiten“ gibt es nur im ⋯-Menü, ein Tipp auf den Titel tut nichts. Der Einkaufskorb neben „Jetzt kochen“ hat keine Beschriftung. „+“ und die Ansicht-Umschaltung sind ebenfalls nur Symbole. | A7, J31 |
| 35 | Posteingang | Importierte Rezepte sind „unsichtbar“: Die Startseite meldet „Noch keine Rezepte“, und nirgends steht eine Zahl. Man denkt, der Import sei kaputt, und importiert alles erneut. | J13 |
| 36 | Einrichtung | Fachwörter (Repository, Branch, Fine-grained Token, Einrichtungs-Text). Die drei Wege wirken gleichwertig, „Sync einrichten“ wirkt wie die richtige Wahl. Fürs zweite Gerät fehlt ein klares „Lass dir den QR-Code zeigen“. | J4, A31, A32 |
| 37 | Vertrauen in Sync | Man weiß nicht, ob der Partner die eigenen Einkäufe sieht. Fehler werden nicht erklärt, und nicht übertragene Einträge sind nicht gekennzeichnet. | J36, A20 |
| 38 | iPhone | Es gibt kein „Teilen an reciP“ (technisch geht das auf iOS nicht). Der „Einfügen“-Knopf scheitert, und eine Anleitung, wie man auf dem iPhone ein Rezept aus TikTok oder Instagram holt, fehlt. | J10 |
| 39 | TikTok/Instagram-Links | Es kommt nur die allgemeine Meldung „kein Rezept gefunden“. Anders als bei KptnCook fehlt der Hinweis „Mach Screenshots“. | J11 |
| 40 | Home-Bildschirm / Datenverlust | Der Hinweis „zum Home-Bildschirm hinzufügen“ fehlt. Safari kann die Daten von nicht installierten Web-Apps löschen. Die Warnung „Browser darf Daten löschen“ verunsichert. Ohne Sync gibt es keine Erinnerung an eine Sicherung. | J8, A9 |
| 41 | Timer-Alarm | Nur dreimal kurz piepen, keine Wiederholung. Bei stummem iPhone ist nichts zu hören. Den Timer-Start (grün hinterlegtes „30 min“) erkennt man nicht. | A4, J43, A22 |
| 42 | Rückgängig | Kein einheitliches „Rückgängig“ nach dem Löschen. Dass man Einkaufs-Einträge durch Wischen oder langes Drücken löscht, entdeckt niemand. Beim Wischen wird die Zeile leer. | A8, J35 |
| 43 | Ausgegraute Knöpfe | Bei „Weiter“, „Fertig“, „Importieren“ und „+“ steht nirgends, warum sie nicht gehen. Ein vorhandener Hinweistext wird nie angezeigt. | J6, A29 |
| 44 | Barrierefreiheit | Viele Texte sind nur 12–13 px groß. Viele Knöpfe sind 36 statt 44 px (Portionen −/+, Filter-Chips, Sync-Plakette, Kamera/Galerie). | A27, J32 |
| 45 | Editor | Die grauen Beispieltexte in Zutaten und Zubereitung sehen aus wie ein schon vorhandenes Rezept. | A28 |
| 46 | Hilfe | Es gibt keine Hilfe-Seite in der App (Wischen, langes Drücken, Zuordnen, Timer). | A34 |
| 47 | Fachwörter allgemein | Posteingang, Import-Dienst, Vorratsartikel/Grundzutat (beide Wörter für dasselbe), Sync-Protokoll, Ausstehende Änderungen, Tags, Quellen-Link | J47, A31, A23 |

## 3. Kleinere Verbesserungen

- **Überrasch mich:** Die Karte öffnet nur die Seite, man muss ein zweites Mal tippen. Die Rezeptkarte selbst lässt sich nicht antippen. (J24)
- **Filter:** Aktive Filter rutschen aus dem Blick. Die Filter-Chips liegen rechts außerhalb des Bildschirms. „Max. Zeit“ hat nur einen Schieberegler, keine Schnellwahl. (J22, A40)
- **Einkaufs-Sheet:** Vorratsartikel (Mehl, Salz …) sind ohne Erklärung abgewählt. (A23)
- **Einkaufsliste:** Abgehakte Einträge springen sofort ans Ende („ist das jetzt weg?“). Es gibt keine Kategorien-Überschriften und keinen Hinweis, wer etwas eingetragen hat. (A24, J37)
- **Profilwechsel:** Ein einzelner Tipp genügt, ohne Rückfrage oder Bestätigung. (A30)
- **Export:** Es fehlt der Hinweis, wo die Datei liegt, und ein Teilen-Knopf. (A33)
- **Teilen ohne Teilen-Dialog:** Es erscheint nur „In die Zwischenablage kopiert“ ohne Erklärung. (A44)
- **Portionen:** Die Zahl lässt sich nicht direkt eintippen, man braucht viele kleine Tipps. (A45)
- **Anrede:** du und ihr gemischt. (A37)
- **„Spracherkennung“** statt „Texterkennung“. Beim ersten Mal braucht sie Internet, das sieht man nur im Kleingedruckten. Ein Fortschrittsbalken fehlt. (A38, J15)
- **Mehrdeutige Wörter:** „Küche“ klingt nach Möbeln. „Sammlung“ meint einmal alle Rezepte und einmal eine Mappe. (A36)
- **Screenshot-Zuordnung:** „Neu beginnen“ steht direkt unter „Rezept anlegen“ und fragt nicht nach. (J17)
- **Toasts** bleiben über Seitenwechsel stehen und verdecken Knöpfe. (J46)
- **Langes Drücken in der Liste:** Kollidiert vermutlich mit dem iOS-Linkmenü. Die Mehrfachauswahl kann nur „Zu Sammlung“. (J26)
- **Kochmodus:** Ein Hinweis auf die Wischgeste fehlt. (J45)
- **Leere Suche:** Es kommen keine Vorschläge, Emojis werden nicht ignoriert. (J21)
- **Zutatenkatalog:** Wirkt leer (nur ein Suchfeld), keine Tippfehler-Toleranz. Im Zuordnen-Dialog ist „neu anlegen“ zu prominent und erzeugt Dubletten. (A43, A15)
- **Doppeltipp auf „Los geht's“** markiert Text auf der nächsten Seite. (A47)

## 4. Was gut funktionierte

- Rückfragen beim Rezept-Löschen, bei „Liste leeren“, bei ungespeicherten Änderungen im Editor (auch bei der Zurück-Taste) und beim ✕ im Kochmodus.
- Die Suche verzeiht Tippfehler („zuchini“, „apfel kuchen“, „Äpfel“).
- Ganze Sätze in Resten („übrige gekochte Kartoffeln von gestern“ → Kartoffel), „ca. 200gr Butter“ und „eine Prise Salz“ werden richtig erkannt.
- Schnell auch mit 1000 Rezepten (Startseite ca. 0,8 s, Suche < 150 ms).
- KptnCook-Links werden erkannt und zum Screenshot-Import umgeleitet.
- Der Kochmodus ist groß und klar, und Wischen wechselt den Schritt.
- Einträge offline auf die Einkaufsliste setzen funktioniert.
- **Keine KI-Knöpfe sichtbar** (korrekt).
- Keine Abstürze. Der einzige Fehler in der Konsole war der blockierte Download für die Texterkennung.

## 5. Unsicherheiten und nicht geprüft

- Kein echtes iPhone/Safari, sondern Chromium mit iPhone-Maßen. Zwischenablage, langes Drücken, Ton bei Stummschaltung und Home-Bildschirm-App sind auf echten Geräten zu prüfen.
- **Echter Sync zwischen zwei Handys und echter Link-Import** wurden nicht getestet (nur Fehlerfälle, simuliert).
- Die echte Texterkennung war nicht testbar (Download blockiert). Die Zuordnung (Nr. 15) wurde mit simuliertem Text geprüft.
- Offline-Verhalten der installierten App (Service Worker) war im Entwicklungsmodus nicht aktiv.
- Widersprüche zwischen den Agenten: Gisela meinte, „Eier und Butter und Brot“ ergebe drei Einträge, und ein Doppeltipp auf einen Stern lösche nichts. Beides stimmt laut Code nicht, Jonas' Befunde (Nr. 7, Nr. 20) sind richtig.
