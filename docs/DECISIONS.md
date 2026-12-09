# Entscheidungslog

Kurzformat: **Entscheidung** – Grund – Alternativen.

## Phase A – Fundament

1. **pnpm-Monorepo** (`apps/web`, `apps/worker`, `packages/shared`). – Gemeinsame Typen und Logik für App und Worker ohne Build-Schritt (TS-Quellen werden direkt importiert). – npm-Workspaces (langsamer, schwächere Isolation).
2. **Vite 8 + React 19 + TypeScript 6.0** – React hat das größte Ökosystem (Router, Dexie-Hooks, Testing). TypeScript 6.0 statt 7, weil `typescript-eslint` 7 noch nicht unterstützt. – Svelte (schlanker, aber weniger vertraut für künftige Sessions).
3. **Tailwind CSS v4** mit `@theme inline`, das nur auf CSS-Variablen `--recip-*` zeigt. Die Variablen werden aus `packages/shared/config/brand.ts` erzeugt und beim Build in `index.html` eingefügt. – Eine einzige Stelle für Name, Farben, Schrift, Icon; kein Aufblitzen falscher Farben. – Tokens als CSS-Datei pflegen (zweite Quelle neben dem Manifest).
4. **Hash-Routing** (`#/recipes/…`). – Funktioniert auf GitHub Pages im Unterpfad ohne Server-Konfiguration und offline. Zusätzlich wird `404.html` als Fallback kopiert. – History-Routing mit 404-Trick (fehleranfälliger beim Service Worker).
5. **Dexie 4 (IndexedDB)**, eine Tabelle pro synchronisierter Sammlung, erzeugt aus der Sammlungs-Registry. – Generisch, eine neue Sammlung = ein Eintrag (+ `DB_VERSION` erhöhen, das verlangt Dexie).
6. **Favoriten als eigene Sammlung** (`favorites`, Datensatz-ID = Rezept-ID) statt Feld am Rezept. – Sonst würde „Favorit setzen“ auf Gerät A mit „Rezept bearbeiten“ auf Gerät B per last-write-wins kollidieren.
7. **Deterministische IDs** für Bewertungen (`rezept:person`), Favoriten und Sammlungs-Zuordnungen. – Gleichzeitiges Anlegen auf zwei Geräten erzeugt keine Duplikate.
8. **Kein Index-Signatur-Typ für unbekannte Felder**, sondern Regel „Datensätze nur per Spread kopieren“. – Index-Signaturen machen `Omit<>`/`Pick<>` in TypeScript unbrauchbar. Unbekannte Felder bleiben trotzdem erhalten.
9. **Profile und Küchen-Anpassungen** als Datensätze in `settingsShared` (`profile:<id>`, `cuisine:<id>`). – Generischer Schlüssel-Wert-Speicher, jeder Eintrag einzeln mergebar.
10. **Import-Posteingang** = Rezepte mit `inbox: true` in der normalen `recipes`-Sammlung. – Wird synchronisiert, beide können prüfen; keine Extra-Sammlung nötig.
11. **Lokale Geheimnisse** (Token, Worker-Schlüssel) nur in IndexedDB (`kv`) des Geräts. – Nie im Code-Repo, nie im Daten-Repo.
12. **Playwright 1.63** (statt neuester Version) – passt zu den in der Entwicklungsumgebung vorinstallierten Browsern. WebKit ist dort nicht installiert, iPhone-Abläufe werden mit Chromium + iPhone-Viewport emuliert; echtes Safari prüft der Auftraggeber auf dem Gerät.
13. **Schriften nur im Latin-Subset** selbst gehostet (`@fontsource`). – Kleinerer Offline-Cache.

## Import-Dienst (Worker)

14. **HTML-Parsing mit `node-html-parser`** – reines JavaScript, klein, läuft im Worker und in Tests. – linkedom/jsdom (größer bzw. im Worker nicht lauffähig).
15. **SSRF-Schutz** über Namens- und IP-Prüfung jeder Weiterleitung, nur Ports 80/443; DNS-Auflösung ist im Worker nicht prüfbar, Cloudflare blockt interne Netze zusätzlich.
16. **Extraktor-Strategie:** das erste vollständige Ergebnis (Zutaten + Schritte) gewinnt, sonst das vollständigste Teilergebnis mit Warnung.
17. **`/image` lehnt SVG ab** (könnte Skripte enthalten).
18. **KptnCook:** Teilen-Links leiten auf eine Web-Seite weiter, die laut öffentlichen Berichten nur eine Vorschau enthält. Der Extraktor nutzt nur standardisierte Daten (JSON-LD/Microdata); fehlen sie, leitet die App zum Screenshot-Import. Muss mit einem echten Link geprüft werden (siehe `apps/worker/KPTNCOOK.md`).

## Zufall, Reste, Einkaufsliste

19. **Löschen einzelner Einkaufs-Einträge** per Wischen oder langem Drücken (zeigt einen Löschen-Knopf), ohne zusätzliche Rückfrage. – Schnell mit einer Hand; „Liste leeren“ und „Abgehakte entfernen“ fragen nach.
20. **Eingabe in der Einkaufsliste** wird zerlegt („200 g Mehl“ → Menge, Einheit, Zutat); freie Einträge wie „Spülmittel“ bleiben Text.
21. **Resteverwertung nutzt dieselben Filter** wie die Rezeptliste (gemeinsamer Filterzustand); ein späterer Vorratsschrank fließt über `available` ein.

## Rezept-Oberfläche

22. **Virtualisierte Rezeptliste** (feste Zeilenhöhen, eigene `VirtualList`) – flüssig auch mit 1000+ Rezepten; Test misst Filter+Sortierung+Suche < 100 ms.
23. **Favorit als Stern-Knopf**, Durchschnittsbewertung als Text „Ø 4,3“ – keine Verwechslung.
24. **Bewertungen, Sammlungen, Notizen werden sofort gespeichert** (kein extra Speichern-Knopf).
25. **Timer im Kochmodus** basieren auf Zeitstempeln – laufen nach Rückkehr in die App korrekt weiter; auf gesperrten iPhones kann nicht geklingelt werden (Hinweis in der App). *Abgelöst durch Nr. 70: Timer gelten app-weit und liegen in `localStorage`.*
26. **Demo-Daten** (`?seed=demo`, `?seed=many` für 1000 Rezepte) nur im Entwicklungsmodus bzw. mit `VITE_RECIP_DEMO=1`; im normalen Build nicht enthalten.

## Import-Oberflächen

27. **Import-Warteschlange:** 2 Links gleichzeitig, 1 Screenshot-OCR gleichzeitig, 1,5 s Abstand pro Webseite, 3 Versuche mit wachsender Pause bei Netzfehlern/429. Läuft nach dem Öffnen der App automatisch weiter.
28. **KptnCook-Links im Massen-Import** werden separat aufgelistet (Hinweis auf Screenshot-Import), wenn der Dienst keine Daten liefert.
29. **Screenshot-Stapel-Rezepte** bekommen immer den Hinweis „Texterkennung prüfen“ und werden deshalb nicht automatisch gesammelt übernommen.
30. **Texterkennung (Tesseract.js)** lädt Programm- und Sprachdaten beim ersten Gebrauch aus dem Internet (jsDelivr-CDN) und speichert sie im Offline-Cache. – Mitliefern würde den App-Download um ~15 MB vergrößern.
31. **Felder löschen über `undefined`**: Repositories mischen neue Werte in den gespeicherten Datensatz (damit unbekannte Felder erhalten bleiben). Ein Feld wird daher mit `undefined` geleert, nicht mit `delete`.

## Sync und Bilder

32. **Git Data API statt „Contents API + SHA“** – alle geänderten Dateien in einem atomaren Commit; trotzdem ETag/SHA-basierte optimistische Sperre (Ref-Update nur als Fast-Forward, 409/422 = Konflikt → neu laden, mergen, erneut schreiben). Leeres Repo: erste Datei per Contents API.
33. **ETag auf `git/ref`** – Antwort 304 = unverändert und zählt nicht gegen das Rate-Limit; danach Baum (`?recursive=1`) und nur geänderte Dateien laden.
34. **Stabile Serialisierung** (Schlüssel sortiert, ein Datensatz pro Zeile) – byte-identische Dateien auf beiden Geräten, „unverändert → nicht hochladen“ funktioniert, kleine Diffs im Daten-Repo.
35. **Erst hochladen, dann lokal schreiben** – stirbt die App dazwischen, wird beim nächsten Sync einfach erneut gemergt.
36. **Bilder in eigenen, gebündelten Commits nach dem Daten-Sync** – blockieren Rezepttexte und Einkaufsliste nie.
37. **WebP-Unterstützung wird einmal pro Sitzung geprüft**, sonst JPEG (ältere iOS-Versionen).
38. **Einstellungen als Liste mit Unterseiten** – übersichtlicher auf dem Handy.
39. **Einrichtung: erst verbinden, dann Profile** – ein zweites Gerät übernimmt die vorhandenen Profile.
40. **Import-Dienst-Test** prüft Erreichbarkeit (`/health`) und den Schlüssel (authentifizierte Anfrage).

## Zutaten-Logik

41. **Behälter-Einheiten bleiben** („1 Dose (400 g) Kichererbsen“ → 1 Dose, Notiz „400 g“) – so kauft man ein, und es skaliert in ganzen Dosen.
42. **Metrische Angabe in Klammern gewinnt** bei imperialer Haupteinheit („1 cup (240 ml) water“ → 240 ml); bei metrischer Haupteinheit wird die Klammer verworfen.
43. **„etwas“, „nach Belieben“, „n. B.“** ergeben keine Menge (Text in der Notiz); nur „optional“/„evtl.“ markiert als optional.
44. **Runden nach Umrechnung:** g auf 1 (< 20 g), 5 (< 250 g), sonst 10; ml auf 5 (< 50 ml), sonst 10 → 1 cup = 240 ml, 1 cup Mehl = 125 g, 8 oz = 225 g.
45. **Fahrenheit:** Ofentemperaturen auf 10 °C gerundet (400 °F → 200 °C, 350 °F → 180 °C), sonst auf 5; steht °C schon dabei, wird dieser Wert genommen.
46. **Katalog-Zuordnung in drei Stufen** (exakt → bereinigt/Plural → Teilwort). Vorratsartikel nie über Wortteile (sonst „Zuckerschoten“ → Zucker); pflanzliche Zusätze (vegan, Soja, Hafer …) verhindern Teiltreffer („vegane Butter“ ≠ Butter).
47. **Küchen-Erkennung gewichtet** (Titel 4, Tags/Kategorie 3, Beschreibung 1,5, Zutaten 1, Schritte 0,5, Quellangabe +6); spezifische Küche schlägt Oberbegriff.
48. **„Salz und Pfeffer“** ohne Mengen wird in zwei Zutaten aufgeteilt, wenn beide Teile im Katalog stehen.
49. **Basis-Katalog mit 479 Zutaten**; einige ähnliche Artikel sind zusammengefasst (z. B. Nudelsorten) und lassen sich per eigenem Synonym/Zutat verfeinern.

## KI und Feinschliff

50. **KI über Claude im Import-Dienst** (offizielles Anthropic-SDK, strukturierte JSON-Ausgabe). – Der Schlüssel bleibt Worker-Secret; die App kennt nur Worker-Adresse und reciP-Schlüssel. Ergebnisse sind `ImportedRecipe`, damit Parser, Katalog und Prüfen-Schritt gleich bleiben. – Direkter Aufruf aus der App (Schlüssel wäre auf den Handys), eigener Server (Kosten, Wartung).
51. **Ohne `AI_API_KEY` sind alle KI-Knöpfe unsichtbar** (`/ai/capabilities` liefert eine leere Liste). – Die App funktioniert ohne KI vollständig; nichts verweist auf etwas, das nicht da ist.
52. **Standardmodell Claude Opus 5.5, per Repository-Variable `AI_MODEL` änderbar**, Aufwand pro Route (`low`/`medium`), server-seitige Fallbacks bei fälschlichen Ablehnungen. – Gute Erkennung von Screenshots; der Auftraggeber kann ohne Code auf ein günstigeres Modell wechseln.
53. **Eigenes KI-Rate-Limit (10/min pro Schlüssel+IP)** zusätzlich zum allgemeinen (30/min). – Jede KI-Anfrage kostet Geld; ein Ausgabenlimit im Anthropic-Konto empfiehlt `SETUP.md` zusätzlich.
54. **Bilder werden vor dem Hochladen auf 1800 px verkleinert (JPEG)**, höchstens 6 pro Anfrage. – Kleine Uploads, Text bleibt lesbar.
55. **KI-Rezepte landen im Eingang mit Hinweis „Von der KI – bitte prüfen“**; Rezeptideen werden erst gespeichert, wenn man sie übernimmt. – KI kann sich irren; nichts landet ungeprüft in der Sammlung.
56. **Screenshot-Stapel mit KI fällt bei Fehlern auf die Texterkennung im Gerät zurück.** – Ein Stapel bricht nicht ab, nur weil das Netz kurz weg ist.
57. **Rezeptfoto im Screenshot-Stapel pro Rezept ausschneidbar**, gemerkt am Quell-Screenshot. – Überlebt Umgruppieren; ohne Ausschnitt bleibt das Rezept ohne Foto (automatisches Zuschneiden würde oft Statusleiste/Text erwischen).
58. **Ungespeicherte Änderungen im Rezept-Editor** werden über `useBlocker` (React Router) und `beforeunload` abgefangen. – Gilt für Zurück, Abbrechen und die Navigation; gespeicherte oder bewusst verworfene Änderungen gehen ohne Rückfrage durch.
59. **Eine Filter-Bedienung (`ui/FilterControl.tsx`) für Startseite und Zufall/Reste.** Die Startseite zeigt weiterhin jeden Filter als eigenen Chip, Zufall und „Was muss weg?“ einen kompakten „Filter“-Knopf. – Gleiches Verhalten (Zeit-Regler, Auswahl-Chips) ohne doppelten Code.
60. **Keine kostenlose KI-Alternative (z. B. Cloudflare Workers AI) – vorerst.** Die Texterkennung im Gerät reicht für den Start; KI bleibt optional mit eigenem Anthropic-Schlüssel. – Kostenlose Modelle erkennen deutsche Screenshots deutlich schlechter; kostenlose Stufen anderer Anbieter (z. B. Gemini) dürfen Eingaben zum Training nutzen. Nachrüstbar über das `AiModel`-Interface in `apps/worker/src/ai/claude.ts`.

## Rückmeldungen aus der ersten Nutzung

61. **Hell/Dunkel/Wie das Handy, Standard hell; Wahl pro Gerät in `localStorage`**, ein kleines Skript in `index.html` setzt `data-theme` vor dem ersten Zeichnen. `theme-color` folgt dem Hintergrund, damit Status- und Adressleiste nicht als weiße oder grüne Balken auffallen. Das dunkle Schema ist heller (Dunkelgrau statt fast Schwarz). – Kein Aufblitzen, funktioniert offline. Die Navigationsleiste von Android lässt sich aus einer Web-App nicht zuverlässig einfärben. – Einstellung synchronisieren (jedes Handy darf anders aussehen).
62. **Texterkennung verwirft Zeilen mit niedriger Tesseract-Sicherheit**, es sei denn, sie bestehen überwiegend aus echten Wörtern oder beginnen mit einer Menge. Unlesbare Brüche („1/,“) werden als ½ eingesetzt und mit **Menge prüfen** markiert; bekannte Knöpfe und Texte der KptnCook-App werden ignoriert. – Weniger Zeichensalat, ohne echte Zeilen zu verlieren. – Bild vorbearbeiten (brachte bei den Testbildern nichts).
63. **Bildausschnitt: Screenshot scrollbar in voller Breite, Rahmen per Tippen setzen, verschieben und an den Ecken ziehen** (Standard 4:3). – Lange Screenshots waren vorher so klein, dass das Ziehen auf dem Handy nicht ging.
64. **Deutsche Zutatennamen nur in der Anzeige** (Zutatenliste, Kochmodus, Einkaufsliste), das Rezept bleibt unverändert. Quelle: eine selbst geschriebene Tabelle `ingredient-names.en-de.json` und der Zutaten-Katalog; bei Sammel-Einträgen (z. B. Reis) wird die Sorte übernommen („jasmine rice“ → „Jasminreis“). Ohne sicheren Treffer bleibt der englische Name. Standard an, abschaltbar. – Keine KI nötig, Rückweg jederzeit möglich. – Rezepte beim Import übersetzen (Original ginge verloren).
65. **Imperiale Einheiten im Zubereitungstext werden beim Anzeigen umgerechnet** (cups, oz, lb, fl oz, Brüche wie „1 ½ cups“). – Gilt auch für schon gespeicherte Rezepte.
66. **Tags mit fester Liste deutscher Namen** (`packages/shared/config/tags.ts`): Import und Editor speichern den deutschen Namen, Anzeige und Suche vereinheitlichen auch alte Rezepte. Unbekannte Tags bleiben, wie sie sind. – Keine doppelten Tags in zwei Sprachen. – Automatische Übersetzung (unzuverlässig bei kurzen Wörtern).
67. **Teilen von Bildern auf Android über ein POST-Share-Target**: der Service Worker (`public/share-target-sw.js`) legt die Bilder im Cache ab und leitet zum Screenshot-Import weiter; Links laufen über denselben Weg weiter zum Link-Import. iOS bietet Web-Apps keinen Eintrag im Teilen-Menü, dort gibt es **Aus Zwischenablage einfügen**. – Eine native App nur dafür wäre unverhältnismäßig.
68. **Deutsche Texte sachlich, ohne Slogans** (Regel in `CLAUDE.md`). – Wunsch der Nutzer.

## Usability-Test, Paket 1 (Datenverlust und Vertrauen)

69. **Gelöschte Rezepte: „Rückgängig“ direkt nach dem Löschen und ein Bereich „Zuletzt gelöscht“ für 30 Tage.** Das Rezept bleibt dafür als Datensatz mit Lösch-Markierung erhalten und wird nur ausgeblendet; Wiederherstellen setzt die Markierung zurück und synchronisiert normal. Favorit, Bewertungen, Notizen und Sammlungs-Einträge, die mit dem Rezept gelöscht wurden, tragen `deletedWith` und kommen mit zurück. Die Bilder bleiben, bis das Rezept endgültig gelöscht wird; spätestens einen Tag vor Ablauf der 30 Tage entfernt die App sie beim Start. – Ein versehentliches Löschen war vorher endgültig, auch auf dem anderen Handy. – Nur „Rückgängig“ (hilft nicht, wenn man es erst später merkt).
70. **Timer laufen in der ganzen App weiter**, mit einer Leiste oben auf allen Seiten (`app/TimerBar.tsx`, Timer in `services/timers.ts`, gespeichert in `localStorage`). Das Verlassen des Kochmodus beendet keine Timer mehr und fragt deshalb nicht mehr nach. Ein Tipp auf die Leiste öffnet den Kochmodus des Rezepts. Die Leiste steht oben, weil unten schon Navigation, Aktionsleisten und Hinweise liegen. – Vorher gingen Timer mit der Zurück-Taste verloren und klingelten nie. – Nur eine Rückfrage beim Verlassen des Kochmodus.
71. **Einrichtung: „Weiter“ erst nach erfolgreichem Verbindungstest.** Wer zurückgeht und „Erstmal nur auf diesem Gerät“ wählt, startet ohne Sync-Einstellungen. – Ein falscher Token fiel vorher erst später als dauerhafter „Sync-Fehler“ auf. Ohne Internet wählt man zuerst „Nur auf diesem Gerät“ und richtet Sync später ein. – Speichern mit Warnung.
72. **Zweites Gerät: erst Daten laden, dann weiter.** Wer sich mit einem bestehenden Sync verbindet, legt nie neue Profile an; schlägt das Laden fehl, gibt es „Erneut versuchen“. Überzählige Profile lassen sich in den Einstellungen löschen. – Vorher entstanden nach einem Ladefehler doppelte Profile.
73. **Einkaufsliste behält den getippten Text** (ohne Menge und Einheit). Nur wenn der Name eindeutig eine Katalog-Zutat ist („Zwiebeln“, „Sahne“), wird sie verknüpft und mit derselben Zutat aus Rezepten zusammengefasst; Wortteile reichen dafür nicht. Wer einen Vorschlag antippt, bekommt den Katalognamen. – Vorher wurde aus „nudeln n bisschen salz“ nur „Salz“.
74. **Getippte Einkaufs-Einträge werden bei Komma, Semikolon, Zeilenumbruch, „und“ und „&“ aufgeteilt.** „milch, brot und eier“ ergibt drei Einträge, „Salz und Pfeffer“ zwei. Ein Dezimalkomma („1,5 kg“) teilt nicht. Nebenwirkung: „200 g Feta, gewürfelt“ wird ebenfalls zu zwei Einträgen.
75. **Doppeltipp-Schutz über `Button once`:** Der zweite Tipp eines Doppeltipps (innerhalb von 600 ms oder als Doppelklick erkannt) wird ignoriert. Gilt für Knöpfe, die Daten anlegen („Zutaten hinzufügen“, „Gekocht“, „Weiter“ in der Einrichtung). Einträge, die trotzdem doppelt entstehen, lassen sich löschen, mit „Rückgängig“. – Ein bewusster zweiter Versuch nach einer Fehlermeldung bleibt möglich. – Knöpfe bis zum Ende der Aktion sperren (wirkt nicht, wenn die Aktion sofort fertig ist).

## Farbschemata und Antworten vom 09.12.2026

76. **Sechs Farbschemata, jeweils hell und dunkel, Wahl pro Handy:** Natürlich (Wald, Erde), Schlicht (Graphit, Taube), Bunt (Himbeere, Kobalt). Sie stehen in `packages/shared/config/brand.ts` (`colorSchemes`), `brandCss()` erzeugt pro Schema Variablen für `<html data-color-theme="…">`, zusätzlich zu `data-theme` für hell/dunkel. Die Wahl liegt in `localStorage` (`recip.colorScheme`) wie `recip.theme` und wird vor dem ersten Zeichnen gesetzt; die Statusleiste folgt dem Schema. Standard ist Wald. Fehler- und Warnfarben sind in allen Schemata gleich. Ein Test prüft die Kontraste aller 12 Varianten. Das App-Symbol bleibt unabhängig vom Schema salbeigrün. – Die fünf älteren Vorschläge (Salbei, Taubenblau, Terrakotta, Olive, Pflaume) sind damit ersetzt. – Schema synchronisieren (jede Person soll ihr eigenes wählen).
77. **Ein zweiter Tipp auf denselben Stern löscht die Bewertung.** Das ist Absicht (Befund U20 bleibt bestehen).
78. **Ändert sich die Regel für die Ernährungsform (z. B. optionale tierische Zutaten), werden alle Rezepte neu eingestuft**, nicht nur neue.
79. **Hinweis „Zum Home-Bildschirm hinzufügen“ und eine Hilfe-Seite kommen in die Einstellungen**, nicht auf die Startseite.

## Feedback-Runde 1 (`docs/feedback.md`)

80. **Kochmodus „Dafür brauchst du“: bei Namen aus mehreren Wörtern zählt nur das Hauptwort als eigener Suchbegriff**, nicht einfach das letzte Wort. Das Hauptwort ist das letzte Wort vor einem nachgestellten Zusatz („in Stücken“, „zum Braten“, „of garlic“) und ohne Form-, Zubereitungs- und Partizipwörter (Stücke, Scheiben, Würfel, gemahlen, gekocht, ungesüßt …). Aus „butter in stücken“ wird „butter“, aus „olivenöl zum braten“ „olivenöl“. – Vorher passte „Stücke“ im Schritt zu Butter und „braten“ zu Olivenöl (Eintrag 8). – Das Zusatzwort ganz abschaffen (dann fände „Zwiebel würfeln“ die „rote Zwiebel“ nicht mehr); nur einzelne Synonyme löschen (behebt die Ursache nicht).
81. **Mus, Paste und Creme sind eigene Katalog-Zutaten**, wenn sie im Laden ein anderes Produkt sind als die Hauptzutat: Cashewmus, Kokosmus, Sardellenpaste, Balsamicocreme, Bonitoflocken. Synonyme, die gar nicht zur Zutat gehören, sind entfernt (bohnenmus, reisflocken, ahornzucker). Gemahlene Gewürze (Kurkumapulver), Erdnussmus/Erdnussbutter und Tahin/Sesammus bleiben zusammen, weil es dasselbe Produkt ist. – Einkaufsliste und Vorräte führten sonst Cashewkerne statt Cashewmus. Bereits gespeicherte Rezepte behalten ihre alte Zuordnung, bis die Zutatenzeile im Editor gespeichert wird.
82. **Geratene Mengen bleiben markiert: neues Feld `amountUncertain` an der Rezept-Zutat** (und an `ImportedIngredientLine`). Der Texterkennungs-Import setzt es für Zeilen, in denen ein unlesbarer Bruch durch ½ ersetzt wurde. Zutatenliste, Kochmodus („Dafür brauchst du“) und die Vorschau im Editor zeigen dann **Menge geraten**, die Rezeptansicht zusätzlich einen Hinweis. Die Markierung bleibt, solange die Zeile unverändert ist (Abgleich über den Originaltext `raw`), und fällt weg, sobald die Zeile im Editor geändert wird. Der Editor übernimmt dabei auch unbekannte Felder unveränderter Zeilen (`carryOverIngredients`). – Ohne Feld ging der Hinweis „Menge prüfen“ nach dem Import verloren (Eintrag 8). – Markierung im Text der Zeile (z. B. „½?“, würde beim Skalieren und in der Einkaufsliste stören); eigene Liste am Rezept (zwei Geräte könnten sie gleichzeitig ändern). Brüche in kleiner Schrift werden jetzt auch gelesen, wenn die Texterkennung sie als hoch-/tiefgestellte Ziffern oder mit Bruchstrich „⁄“ liefert („¹/₄“, „1¹/₃“, „1 1⁄3“).
83. **Titelzeilen: aufeinanderfolgende Zeilen mit „Titel“ ergeben einen Titel**, eine am Bindestrich getrennte Zeile wird ohne Leerzeichen angehängt („Linsen-Gemüse-“ + „Eintopf“). Wirkt eine Titelzeile falsch gelesen (mehr als 10 % Sonderzeichen, einzelne Buchstaben, Ziffern mitten im Wort), zeigt die Zeile **Text prüfen** und das Titelfeld einen Hinweis, bis der Titel geändert wird. – Eintrag 1: die verstümmelte erste Zeile fiel nicht auf. – Verdächtige Zeilen automatisch weglassen (ein richtiger, nur ungewöhnlicher Titel ginge verloren).
84. **Keine allgemeine Bildvorverarbeitung vor der Texterkennung.** Geprüft mit einem selbst erzeugten Testbild (heller Titel auf unruhigem Hintergrund, Brüche in kleiner Schrift): doppelte Größe, Graustufen mit Kontrast und Invertieren verbesserten weder den Titel noch die Brüche und kosteten das 1,5- bis 2,5-fache an Zeit. Die Brüche kamen in allen Varianten als „Y,“, „v,“ oder „1%;“ heraus. Diese Formen werden jetzt ebenfalls als geratenes ½ eingesetzt und markiert. Wirksam war nur eine Maske, die fast weiße Pixel schwarz und alles andere weiß macht: der Titel wurde damit fehlerfrei gelesen. – Offen, nicht umgesetzt: zweiter Erkennungsdurchgang nur für den oberen Bildbereich mit dieser Maske (Aufwand etwa ein halber Tag). Vorher mit echten Screenshots prüfen, weil helle Flächen im Foto (Teller, Lichter) Zeichensalat erzeugen können.
85. **Bildausschnitt ohne eigenen Scrollbereich**: Das Bild steht in voller Breite in der Seite. Wischen auf dem Bild scrollt die Seite, nur der Rahmen und seine Ecken nehmen die Geste an (`touch-action: none` nur dort). – Vorher lag das Bild in einem eigenen Scrollbereich mit `overscroll-behavior: contain`, die Geste blieb darin hängen und die Seite bewegte sich nicht (Eintrag 2). Ersetzt den Teil „Screenshot scrollbar“ aus Nr. 63. – Höhe des Bildes begrenzen (lange Screenshots wären wieder zu klein zum Ziehen).
86. **Rezeptbild aus dem Ausschnitt nur nach „Ausschnitt übernehmen“.** Danach zeigt eine Vorschau das übernommene Bild mit **Ändern** und **Entfernen**; „Kein Rezeptbild übernommen“ steht nur, wenn wirklich keins übernommen ist. Ein gesetzter, aber nicht übernommener Rahmen wird bei „Rezept anlegen“ bzw. „Fertig“ (Stapel-Import) trotzdem übernommen, damit er nicht verloren geht. Schlägt das Ausschneiden fehl, steht eine Fehlermeldung da. – Vorher wurde der Ausschnitt bei jedem Tippen und Ziehen still im Hintergrund erzeugt; ein Fehler dabei ließ den Rahmen stehen und das Bild fehlte ohne Hinweis. Das ist die wahrscheinlichste Erklärung für den ersten Versuch in Eintrag 4, aber nicht belegt. – Ausschnitt weiter automatisch übernehmen und nur die Anzeige verbessern (der Nutzer wünschte einen deutlichen Schritt).
87. **Eigene Schaltfläche „Foto aufnehmen“** im Einzel- und im Stapel-Import (`<input type="file" accept="image/*" capture="environment">`, Komponente `CameraButton`). Die Dateiauswahl von Chrome auf Android bietet keine Kamera an. Das Foto geht durch dieselbe Texterkennung auf dem Gerät wie ein gewähltes Bild. Die Texte heißen jetzt „Fotos und Screenshots“ statt „Screenshots“; Texte, die nur KptnCook betreffen, bleiben bei „Screenshots“. – Kamera über `getUserMedia` mit eigener Vorschau (mehr Code, braucht Kamera-Berechtigung; nur nötig, falls `capture` in der installierten App nicht wirkt).
88. **Startseite ohne Blatt „Rezept hinzufügen“:** In der Kopfzeile stehen drei Schaltflächen nebeneinander, Ansicht ändern, **Neues Rezept** (Plus) und **Rezept importieren** (Download, hervorgehoben), je 44 × 44 px mit `aria-label`. Auf 360 px Breite bleibt links genug Platz für Begrüßung und Name; die Begrüßung wird bei langen Namen gekürzt. Die leere Startseite hatte schon direkte Links und bleibt unverändert. – Ein Schritt weniger (Eintrag 6). – Plus-Knopf mit Auswahl behalten.
89. **Untere Menüleiste verschwindet, solange die Bildschirmtastatur offen ist** (`app/keyboard.ts`). Als offen gilt die Tastatur, wenn ein Textfeld den Fokus hat und die sichtbare Höhe (Fensterhöhe oder `visualViewport`) unter 80 % der vollen Höhe fällt. Die Leiste wird nur unsichtbar (`visibility`, `inert`), der Abstand unten in der Seite bleibt, damit nichts springt. Mit Hardware-Tastatur (keine Höhenänderung) bleibt sie stehen. – Eintrag 3. – Nur auf Fokus reagieren (die Leiste verschwände auch ohne Tastatur); `interactive-widget=overlays-content` im Viewport (die Tastatur würde dann auch Eingabefelder verdecken).
