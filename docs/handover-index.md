# Übergabe: Gesamtüberblick (Stand 23.12.2026)

**Neue Chats beginnen mit [`status.md`](status.md).** Diese Datei ist das Nachschlagewerk zu dem, was live ist, und sagt,
wo die Einzelheiten stehen. Die Einzelübergaben stehen daneben:

| Datei | Inhalt |
|---|---|
| [`status.md`](status.md) | Aktueller Stand: nächste Aufgaben, Handy-Prüfungen, feste Vorgaben, nächste freie Nummern. |
| [`handover-bugs.md`](handover-bugs.md) | Feedback-Runde 1 (`feedback.md`, Einträge 1–8): Stand je Punkt, Reste, Prüfliste fürs Handy. |
| [`handover-changes.md`](handover-changes.md) | Usability-Test (`usability-test-2026-12.md`, U1–U47 und Abschnitt 3): Stand je Punkt, Stolperstellen, Prüfliste. |
| [`feedback.md`](feedback.md) | Rückmeldungen vom Handy mit Status. |
| [`usability-test-2026-12.md`](usability-test-2026-12.md) | Befundliste U1–U47. |
| [`DECISIONS.md`](DECISIONS.md) | Alle Entscheidungen. |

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
- Zutaten zuordnen und erkennen, F14–F16 vom 13.12.2026 (Paket 9, PR #32, Nr. 200–203): Eine neue Zutat aus „Zutat zuordnen“
  heißt wie das Suchwort, der Zeilenname wird ihr Synonym. „Im Katalog bearbeiten“ im Hinweis öffnet den Bearbeiten-Dialog.
  Namen mit Bindestrich („Shiitake-Pilze“) werden erkannt. Neu im Katalog: Currypaste und Portobello. „1 kl. Bund Koriander“
  ergibt 1 Bund, Notiz „klein“.
- Doppelter Import, F13 (Paket 8, PR #33, Nr. 196–198): Gewarnt wird nur, wenn das Rezept schon fertig in den Rezepten ist
  („Schon in deinen Rezepten“, mit „Überschreiben“ und „Verwerfen“). Überschreiben behält die Rezept-ID (Bewertungen,
  Favorit, Sammlungen). Einen Entwurf ersetzt der neue Import ohne Frage. Bei KptnCook zählt die Rezept-ID der geladenen Seite.
  Gilt auch für Screenshot-Import und Warteschlange.
- Pakete vom 13.12.2026, gemergt in PR #24–#30: Mengen im Schritt (Nr. 166–167: Kochmodus zeigt „2 EL“ und klein „von 5 EL“,
  Mengen im Schritt-Text gehen mit den Portionen mit); Startseite, Paket 1 (Nr. 168–171: Symbol-Knöpfe ohne Wörter, „Alle
  auswählen“, vier Ansichten); Profilbilder und „Mehr“, Paket 2 (Nr. 172–176: Profilbilder nur auf diesem Handy, „Mehr“ nach
  Entwurf D); Link und Screenshots als ein Import, Paket 3 (Nr. 177–181); Darstellung F8, F9 (Nr. 182–183: Titel mittig,
  Rezeptfoto von Kante zu Kante); Angefangene Imports F10 (Nr. 184–188: Entwurf bis zu 7 Tage auf dem Handy, feste Leiste unten);
  KptnCook-Fotos F7 (Nr. 189–193: Fotos gehören zum Schritt darunter).
- Umbauten ohne sichtbare Änderung, außer wo genannt: Paket A (PR #35, Nr. 204–205): Verlässt man den Link-Import während er
  lädt, springt die App am Ende nicht mehr in den Editor (U16); Profile und Küchen behalten beim Speichern unbekannte Felder.
  Paket B (PR #36, Nr. 206–207): gemeinsamer Ablauf der Texterkennung, Formular-Logik des Screenshot-Imports in
  `features/import/lib/screenshot-form.ts`. Paket C (PR #34, Nr. 208): Formular-Logik des Editors in
  `features/recipes/lib/recipe-form.ts`.
- Kochmodus, untere Leiste, Kochwasser, Paket 11 (PR #38, Nr. 210–212), F18–F20 vom 13.12.2026: Im ersten Schritt des
  Kochmodus führt der Pfeil links zurück zum Rezept, Timer laufen weiter. Die feste Leiste unten (Auswahlmodus, „Jetzt kochen“, Import) hält ihren Platz frei, das Ende der Seite lässt sich über die Leiste scrollen, auch
  mit großer Schrift; die Zeilen der Startseite überlappen mit großer Schrift nicht mehr. Wasser und Salz in Wendungen wie „in
  Salzwasser kochen“ stehen unter „Dafür brauchst du“ ohne Menge, Wasser zum Waschen und Abschrecken fehlt dort ganz;
  bei Reis, Couscous, Quinoa, Bulgur und Polenta behält das Wasser seine Menge. Mengen für die Leiste (F17) sind zurückgestellt.
- Kochmodus, Foto und Zutaten, Paket 13 (PR #39, Nr. 215), F23 vom 14.12.2026: Text,
  Timer-Knöpfe und „Dafür brauchst du“ stehen im Kochmodus ohne Scrollen auf dem Bildschirm, das Schrittfoto bekommt den Platz,
  der übrig bleibt. Ist das weniger als etwa 96 px, steht ein kleines Vorschaubild neben dem Text. Ein Tipp auf Foto oder
  Vorschaubild zeigt das ganze Foto über dem ganzen Bildschirm; „Foto schließen“ und die Zurück-Taste führen zum Schritt zurück.
  Der Umschalter „Foto ganz zeigen“ ist weg. Passt der Inhalt auch ohne Foto nicht (größte Schrift, viele Zutaten), lässt sich
  wie bisher scrollen.
- KptnCook-Schritte, Paket 12 (PR #40, Nr. 213–214), F21 und F22 vom 14.12.2026: Der KptnCook-Import lässt den Schritt
  „Alles parat?“ samt Foto weg, die Fotos der übrigen Schritte rücken mit. Die Liste solcher Überleitungen („Alles parat?“,
  „Los geht's!“) steht in `packages/shared/config/step-transitions.ts` und gilt auch für die Texterkennung. Aus Screenshots
  gebildete Schritte werden nicht mehr an jedem Satzende geteilt: Mit Zeilenpositionen beginnt ein neuer Schritt nur bei einer
  Nummer, einem größeren Abstand, einem Foto, einem neuen Screenshot ohne Überlappung oder nach einer Zeile, die kein Schritt
  ist. Ohne Positionen (KI) bleibt die Satzende-Regel.
- KptnCook-Screenshots, Paket 14 (PR #42, Nr. 216, 219), F25 und F26 vom 14.12.2026, mit den echten Screenshots nachgestellt.
  F25: Zwei Fotos mit verschiedenem Text darunter zählen immer als zwei Fotos; vorher fehlte das Foto von KptnCook-Schritt 15,
  weil es dem von Schritt 16 sehr ähnlich sieht. F26: Es fehlt kein Schritt. KptnCook zählt „Alles parat?“ als Schritt 01,
  reciP lässt ihn weg (Nr. 213), deshalb sind es 16 statt 17 Schritte und jede Nummer ist um eins kleiner. Beim Nachstellen
  fiel auf: Eine Zeitangabe in orangefarbener Schrift mitten in einem Schritt liest die Texterkennung nicht, sie fehlt im
  Schritt-Text. Behoben in Paket 17 (F28, Nr. 222, PR #44).
- Auswahlrahmen nur ums Foto, Paket 15 (PR #41, Nr. 217), F27 vom 14.12.2026: Im Auswahlmodus liegt der Rahmen um ein
  ausgewähltes Rezept nur um das Foto (Raster) bzw. das Vorschaubild (Liste, Kompakt), ohne Foto um die Ersatzfläche. Der
  Text steht außerhalb des Rahmens. „Nur Text“ bleibt beim farbigen Hintergrund. Beim Auswählen verschiebt sich nichts.
- Link mit Screenshots und Screenshot-Zeilen, Paket 16 (PR #43, Nr. 218, 220, 221), F24, F29 und F30 vom 14.12.2026. F24: Unter „Zeilen zuordnen“ beim Link mit Screenshots tragen
  Zeilen, deren Schritt schon im Rezept steht, ein graues Schild „Im Link“ statt „Zubereitung“, der Text ist blass. Wählt man
  bei einer solchen Zeile „Zubereitung“, wird ihr Schritt trotzdem angehängt und steht unter „Neue Schritte“. F29: „Alles
  parat?“ wirkt im Screenshot-Import wie die Überschrift „Zubereitung“. Die Zeilen danach sind Schritte, keine wird mehr
  Titel; der erste Schritt geht nicht mehr verloren. F30: Eine umgebrochene Schrittzeile, die mit einer Zahl beginnt
  („40 Minuten backen.“), bleibt Teil des Schritts und wird keine Zutat. Mit echten Screenshots noch nicht geprüft.
- Farbige Zeitangabe im Schritt, Paket 17 (PR #44, Nr. 222), F28 vom 14.12.2026, mit einem
  echten KptnCook-Screenshot nachgestellt. Die Texterkennung liest jetzt ein eigenes Graubild: auf dunklem Grund der hellste
  Farbkanal, auf hellem der dunkelste, entschieden pro Bildband. Farbige Zeiten wie „1 min“ und „4 min“ stehen damit im
  Schritt-Text, und der Kochmodus zeigt den Timer-Knopf. Das Uhr-Symbol dahinter, das als „©“ oder „®“ gelesen wird, fällt weg.
  Beim Nachstellen sank der Zeichenfehler im Schritt von 6,2 % auf 0. Die Fotosuche bleibt auf dem Original.
- Rezepte aus dem KI-Chat, Paket 18 (PR #45, Nr. 223–225), F31 vom 15.12.2026. Neuer Import-Weg „Aus KI-Chat einfügen“:
  Die Seite zeigt einen festen Prompt zum Kopieren. Man schickt ihn im Chat (ChatGPT, Gemini, Claude), in dem das Rezept
  entstanden ist, kopiert den Codeblock der Antwort und fügt ihn ein. reciP liest das schema.org-JSON auf dem Handy, ohne
  Import-Dienst und ohne KI-Schlüssel, und verträgt Text um den Codeblock, abschließende Kommas, Kommentare und typografische
  Anführungszeichen. Einträge wie „Für den Teig:“ werden Zutatengruppen. Ohne JSON wird der Text wie bei Screenshots
  zugeordnet, mit dem Hinweis „Aus Text erkannt – Text prüfen“. Gespeichert wird unter „Neu importiert“ mit der Quelle
  „KI-Chat“; ein fertiges Rezept gleichen Titels gibt „Schon in deinen Rezepten“. Bilder aus der Antwort werden nicht
  übernommen, ein eigenes Foto ist optional. Geteilter Text mit JSON-Rezept und ohne Link öffnet direkt diese Seite, ein
  mitgeteiltes Bild wird das Rezeptfoto. Mit echten Chat-Antworten noch nicht geprüft.
- **Gruppen bei jedem Import und Gesprächslinks (Nachtrag zu Paket 18, 15.12.2026)** (PR #46, Nr. 226–227), nach PR #45. Zeilen wie „Für den Teig:“ werden jetzt bei jedem Import zur
  Zutatengruppe, auch bei Links, Dateien und Screenshots; „Zutaten:“ und „Zutaten für 4 Portionen:“ fallen weg (Nr. 226). Ein
  Link auf ein Gespräch in ChatGPT, Gemini oder Claude wird nicht geladen, der Link-Import zeigt stattdessen den Weg über
  „Aus KI-Chat einfügen“ (Nr. 227).
- **Import-Übersicht ohne Scrollen, Paket 19 (F32 vom 15.12.2026)** (PR #47, Nr. 228).
  Die Kacheln auf „Rezept importieren“ sind flacher, die Beschreibungen kürzer und einzeilig, der Abstand zu „Neu importiert“
  kleiner. Auf einem Handy mit 412 px Breite (Pixel 9) liegen alle sechs Arten und „Neu importiert“ ohne Scrollen über der
  Menüleiste. Bei 360 px bricht „Rezept aus ChatGPT, Gemini, Claude“ trotzdem um (Nr. 228). „Manuell eingeben“ bleibt auf der
  Seite, am Kochmodus ist nichts geändert.

- **Fotos im Editor einfügen und zuschneiden, Paket 21 (F34 vom 15.12.2026)** (PR #48, Nr. 231). Beim Rezeptfoto im Editor
  stehen „Foto aufnehmen“, „Aus Galerie“ und „Einfügen“ (Bild aus der Zwischenablage), bei einem Schrittfoto öffnet „hinzufügen“
  bzw. „tauschen“ ein Blatt mit denselben Knöpfen. Jedes neue Bild geht erst durch das Blatt zum Zuschneiden; vorhandene Fotos
  haben „Zuschneiden“. Kann der Browser die Zwischenablage nicht lesen, erklärt ein Hinweis den Weg über langes Drücken.

- **Zutaten im Editor einzeln ändern, Paket 20 (F33 vom 15.12.2026)** (PR #49, Nr. 229–230). Im Editor stehen die Zutaten als Liste, eine Zeile pro Zutat mit Menge, Einheit und Name, darunter klein die
  Zutat aus dem Katalog oder „Nicht zugeordnet“; Überschriften wie „Für den Teig“ sind Zwischenzeilen. Ein Tipp öffnet ein Blatt
  mit Menge, Einheit (Auswahl oder eigene), Name, Notiz, „Optional“, „Zuordnung ändern“ und „Löschen“ (mit „Rückgängig“).
  Pfeile verschieben eine Zeile, unten stehen „Zutat hinzufügen“ und „Überschrift hinzufügen“. „Als Text bearbeiten“ zeigt das
  bisherige Textfeld mit Vorschau, das Handy merkt sich die Ansicht. „Zuordnung ändern“ gibt es auch für erkannte Zutaten: Die
  Zuordnung gilt für das Rezept, solange die Zeile gleich bleibt, und der Katalog lernt den Namen als Synonym. Ist der Name
  schon genau ein Katalogname (etwa „Champignons“), gilt sie nur für dieses Rezept; das Blatt sagt es.

- **Einkaufsliste wie eine Notiz-Checkliste, Paket 22 (F35 vom 20.12.2026)** (PR #50, Nr. 232–234). Ein Tipp hakt sofort ab, ohne auf die Datenbank zu warten; ein zweiter Tipp innerhalb von 350 ms zählt nicht.
  Nach einem Wischen oder langem Drücken wird der nächste Tipp nicht mehr verschluckt, und ein Tipp mit etwas seitlicher
  Bewegung zählt als Tipp (Wischen erst ab 16 px). Abgehakte bleiben grau und durchgestrichen an ihrem Platz, bis drei Sekunden
  lang nichts angetippt wurde. Dann rutschen alle gemeinsam unter „Erledigt (n)“ am Ende, das eingeklappt ist; ein Tipp darauf
  zeigt sie, ein Tipp auf einen Eintrag dort holt ihn zurück, das Handy merkt sich auf oder zu. Die Zeilen sind etwa 44 px hoch
  mit eckigem Kästchen, normalem Text und der Menge grau rechts, ohne Trennlinien. Gruppen stehen klein und grau mit Anzahl
  („Milchprodukte & Eier · 3“). Zähler und Plakette stehen in einer Zeile mit dünnem Balken darunter; „Das andere Handy …“
  steht nur, solange Einträge noch nicht übertragen sind (entfällt wieder, siehe Paket 24). Wischen und langes Drücken zum Löschen bleiben.

- **Balkenfarbe nach Farbschema, Paket 23 (F36 vom 20.12.2026)** (PR #51)
  (Nr. 235–236). Der Build schreibt neben dem bisherigen Manifest zwölf Varianten, eine je Farbschema und Hell/Dunkel, die
  sich nur in der Farbe unterscheiden. Beim Start zeigt die App auf die Variante, die zu Schema und Modus des Handys passt
  (bei „Wie das Handy“ zählt die Einstellung des Handys beim Start), ein Wechsel in den Einstellungen gilt sofort. Die Leiste
  unten am Android-Handy übernimmt die Farbe erst, wenn Chrome die installierte App aktualisiert, das kann bis zu einem Tag
  dauern; darauf weist ein Satz unter dem Farbschema hin (nur Android, installierte App). Edge-to-Edge (App zeichnet bis unter
  die Leiste) ist für installierte Apps nicht dokumentiert und deshalb nicht eingebaut (Nr. 236).

- **Einkaufsliste springt nicht mehr beim Sync, Paket 24 (F37 vom 20.12.2026)** (PR #52, Nr. 237). Die Zeile „n Einträge
  sind noch nicht auf dem anderen Handy“ ist weg; Plakette und Wolken-Symbol je Eintrag bleiben. Das Symbol hat mit Sync immer
  einen festen Platz in der Zeile, sodass sich Umbruch und Höhe nicht ändern. Zähler und Plakette stehen auch mit großer Schrift
  in einer Zeile (die Plakette kürzt ihren Text).

- **Kleine Korrekturen, Paket 25 (20.12.2026)** (Branch `claude/small-fixes-1797771010`, Nr. 238–240). Ein Rezept mit
  nur einem Schritt, der mit „1.“ beginnt, behält das Präfix beim Speichern ohne Änderung (Nr. 238). Screenshot-Aufträge in
  der Import-Warteschlange prüfen Dubletten nach dem Titel: ein fertiges Rezept gleichen Titels ergibt „Schon vorhanden“, ein
  unfertiger Import wird ersetzt (Nr. 239). Eine neue Erkennung im Screenshot-Import ohne Titel übernimmt nicht mehr den Titel
  der vorigen Erkennung, nur ein getippter Titel bleibt (Nr. 240). Die Fortschrittsanzeige der Texterkennung im
  Screenshot-Import wird von Screenreadern angesagt (`role="status"`). Der Knopf „Rezept auf Deutsch übersetzen“ ist
  gestrichen (Nachtrag zu Nr. 152).

- **Texterkennung abbrechen, Paket 26 (20.12.2026)** (Branch `claude/ocr-cancel-1797780145`, Nr. 241). „Abbrechen“ während
  „Texterkennung wird geladen …“ wirkt sofort, nicht erst nach dem Download der Texterkennung; ebenso während ein Bild
  gelesen wird. Gilt für den Screenshot-Import und den Link-Import mit Screenshots.

- **Einkaufsliste: Einträge bearbeiten, Menge vorn, Paket 27 (F38–F40 vom 20.12.2026)** (Branch
  `claude/shopping-edit-1797783958`, Nr. 242–243). Langes Drücken auf einen Eintrag öffnet „Eintrag bearbeiten“ mit Menge,
  Einheit, Name und „Löschen“ (mit „Rückgängig“); ein kurzer Tipp hakt weiter ab, Wischen löscht weiter. Eine zusammengefasste
  Zeile wird beim Übernehmen zu einem Eintrag. Ein neuer Name wird neu im Katalog gesucht (Nr. 242). Die Menge steht vorn in
  gleicher Größe („4 große Kartoffeln“, „500 g Mehl“, „2–3 Eier“), Größenwörter vor dem Namen bleiben im Text, und eine
  getippte Spanne bleibt erhalten (Nr. 243).

- **Foto einfügen auf dem iPhone, Paket 29 (20.12.2026)** (Branch `claude/ios-paste-1797783958`, Nr. 245, F41). „Einfügen“
  im Editor und „Aus Zwischenablage einfügen“ auf den Import-Seiten prüfen jetzt jeden Typ in der Zwischenablage, auch
  Einträge ohne Typ und HEIC (wird in JPEG gewandelt, wenn der Browser es kann). Kommt kein Bild, steht darunter der Grund,
  klein „Gefunden: …“ bzw. „Fehler: …“ und ein Feld, in das man lange drückt und „Einfügen“ wählt.

- **Einkaufsliste nach Läden, Paket 28 (F42 vom 20.12.2026)** (Branch `claude/shopping-stores-1797785811`, Nr. 244).
  Unter Zähler und Balken stehen Reiter: „Alle“, je Laden einer, „Ohne Laden“ und „+“ für das Blatt „Läden“ (anlegen,
  umbenennen, mit Pfeilen sortieren, löschen). Jeder Reiter zeigt die Zahl offener Einträge, das Handy merkt sich den
  zuletzt offenen. Was man in einem Laden-Reiter eintippt, kommt in diesen Laden; Einträge aus Rezepten und Resten kommen
  ohne Laden. Im Blatt „Eintrag bearbeiten“ wählt man den Laden per Chip. Eine Zuordnung Zutat → Laden wird nicht gemerkt.
  Gleiche Zutaten in zwei Läden bleiben zwei Zeilen. Ein gelöschter Laden schiebt seine Einträge nach „Ohne Laden“
  (mit „Rückgängig“). „Abgehakte entfernen“ und „Reiter leeren“ wirken auf den offenen Reiter, unter „Alle“ auf alles.
  Neue Sammlung `stores` (`data/stores.json`); eine ältere App auf dem anderen Handy lässt Läden und Zuordnung in Ruhe,
  zeigt sie aber nicht.
- **Prüfzeile zur Balkenfarbe, Paket 30 (F44 vom 21.12.2026)** (Branch `claude/navbar-probe-1797892474`, Nr. 246).
  Nur in der installierten App auf Android steht unter Einstellungen → Darstellung unter dem Hinweis zur Balkenfarbe eine
  kleine graue Zeile: welche Manifest-Datei die App gerade nennt, deren `theme_color` mit Farbfeld, die Farbe der
  Statusleiste (nur wenn sie abweicht), der App-Stand (Build-Datum und Uhrzeit) und „Update wartet“. Damit lässt sich
  klären, ob reciP die richtige Farbe meldet und Chrome sie ignoriert, oder ob reciP selbst etwas Falsches meldet.
  Ergebnis vom 21.12.2026: reciP meldet die richtige Farbe, Chrome behält die helle; der Balken bleibt, wie er ist (Nr. 246).
- **Schriftgröße des Handys, Paket 31 (F45 vom 22.12.2026)** (Branch `claude/text-scale-1797922525`, Nr. 247).
  `index.html` enthält `<meta name="text-scale" content="scale">`: Chrome auf Android (ab Version 146) gibt die
  Schriftgröße des Handys an reciP weiter, bis 200 %. Vorher blieb die Schrift in reciP immer gleich groß. Mit der
  Standard-Schriftgröße sieht reciP aus wie vorher (Screenshot-Vergleich mit `main`). Für große Schrift brechen
  Kopfzeilen, Kacheln, Felder und Knopfreihen um, wenn sie nicht passen, und Abstände wachsen nicht mehr mit; nichts
  läuft bei 200 % auf 360 und 412 px seitlich über. Safari und Firefox ignorieren die Angabe, auf dem iPhone ändert
  sich nichts. Ob es in der installierten App wirkt, ist nicht belegt (Prüfpunkte 121–123).
- **Screenshot aus sozialen Netzwerken, Paket 32 (F46 vom 22.12.2026)** (Branch `claude/social-lines-1797923230`, Nr. 248).
  Beim Screenshot-Import (auch Link mit Screenshots und „Viele Fotos und Screenshots“) stehen Hashtag-Zeilen mit „…“, ein
  Datum wie „23. Mai“, „Für dich“, Namenszeilen mit Alter („16 Wo.“) und die Kontozeile mit „Folgen“ auf „Ignorieren“. Nach
  „Für dich“, „Alle … Kommentare ansehen“ oder einer Namenszeile werden die Kommentare ignoriert, bis wieder klar Rezepttext
  kommt (Überschrift, nummerierter Schritt, zwei Zutaten mit Menge und Einheit). „Zubereitung:“ mit Doppelpunkt und
  „Zutaten für die Pfanne (zwei Personen)“ sind Überschriften, „Für die süße Sauce:“ wird Zutatengruppe. Fließtext vor den
  Zutaten wird in einem Beitrag ignoriert, die Kontozeile wird nie Titel. Mit erfundenem Text nachgestellt, mit dem echten
  Screenshot noch nicht geprüft.
- **Kleine Wünsche, Paket 34 (F48, F50, F51 vom 22.12.2026)** (Branch `claude/small-wishes-1797924382`, Nr. 250–252).
  F48: Nennt ein Schritt Salz, Pfeffer, Öl oder Wasser und fehlt es in der Zutatenliste, steht es im Kochmodus unter
  „Dafür brauchst du“ am Ende, nur mit Namen oder mit der Menge aus dem Schritt („2 EL Öl erhitzen“, geht mit den Portionen
  mit). Hat die Liste ein Öl, Meersalz oder Pfefferkörner, ist dieses gemeint. Zusammengesetzte Wörter („Salzkartoffeln“,
  „Wasserbad“) und „ohne Salz“ zählen nicht, Waschwasser bleibt weg. Eine Zeile „Salz und Pfeffer“ erscheint nur, wenn der
  Schritt beides nennt, sonst nur das Genannte. Zutatenliste, Einkaufsliste und Rezept bleiben unverändert (Nr. 250).
  F50: Der Prompt unter „Aus KI-Chat einfügen“ verlangt immer Arbeits-, Koch- und Gesamtzeit, fehlende schätzt die KI
  (Nr. 251). F51: Neuer Filter „Gerichtart“ direkt nach „Favoriten“, mit Mehrfachauswahl und „Ohne Angabe“ als letzter
  Auswahl, auch bei Zufall und Reste (Nr. 252).
- **Einkaufen als, Paket 37 (F52 vom 22.12.2026)** (Branch `claude/buy-as-1797928318`, Nr. 253). Zitronensaft und
  -schale stehen auf der Einkaufsliste als Zitronen, Eigelb und Eiweiß als Eier, auch selbst eingetippt. Gerechnet wird
  beim Anzeigen über alle Rezepte, getrennt nach Laden und offen/abgehakt: 2 EL + 1 EL Saft = 1 Zitrone, Saft und Schale
  aus derselben Frucht. Darunter klein, wofür („für 2 EL Saft, Schale“). Schale wird als Bio-Frucht gekauft; reicht sie
  nicht für den Saft, stehen „1 Bio-Zitrone“ und „2 Zitronen“ direkt untereinander, und Abhaken oder ein anderer Laden für
  eine der beiden ändert die Zahl der anderen nicht. Im Zutatenkatalog stellt „Einkaufen als“ das um („Wie im Rezept“,
  „Ein Stück ergibt“, „Bio kaufen“). Neu im Katalog: Limettenschale.
- **Frage beim Zurückgehen auf der Seite, Paket 33 (F47 vom 22.12.2026), und App-Stand unter „Einstellungen“, Paket 38
  (F53 vom 22.12.2026)** (Branch `claude/leave-guard-1797928318`, Nr. 249, 254). F47: Mit einem angefangenen Import oder
  einer ungespeicherten Änderung im Editor fängt reciP die Zurück-Geste auf der Seite selbst ab: in Chrome auf Android über
  einen `CloseWatcher` ohne jede Navigation, sonst (iPhone) über einen zusätzlichen Verlaufseintrag mit derselben Adresse.
  „Import verwerfen?“ bzw. „Änderungen verwerfen?“ erscheint, während die Seite noch zu sehen ist. „Behalten“ und
  „Verwerfen“ gehen danach wirklich zurück; Schließen ohne Wahl bleibt, die nächste Geste fragt wieder. Ohne Entwurf geht
  Zurück mit einer Geste, nach dem Speichern führt Zurück nicht auf eine leere Import-Seite. Am Computer fragt auch Escape.
  Auf dem Handy noch nicht geprüft (Punkte 126–128). F53: Die Prüfzeile unter „Darstellung“ ist weg, der Hinweis zur
  Balkenfarbe bleibt. Ganz unten auf „Einstellungen“ steht klein „App-Stand …“, mit „· Update wartet“, wenn ein Update
  wartet, auf allen Geräten (Punkt 129).
- **Symbole in den Rezept-Kacheln, Paket 39 (F54 vom 22.12.2026)** (Branch `claude/leave-guard-1797928318`, Nr. 255).
  Uhr, Blatt und Stern in den Kacheln „Zeit“, „Ernährung“ und „Bewertung“ auf der Rezeptseite werden auf schmalen Handys
  nicht mehr zusammengedrückt. Unter 400 px dürfen die Kacheln verschieden breit sein, Polster und Lücke sind kleiner;
  alle drei bleiben in einer Reihe, kein Wort wird gekürzt. Bei 412 px (Pixel 9) ist die Reihe pixelgleich mit vorher
  (Punkt 130).
- **Einkaufsliste: Platz beim Abhaken, Rezept aus dem Eintrag, Paket 40 (F55, F56 vom 22.12.2026)** (Branch
  `claude/shopping-place-1797930482`, Nr. 256–257). F56: Ein abgehakter Eintrag bleibt an seinem genauen Platz in der
  Gruppe, bis drei Sekunden nach dem letzten Tipp alle Abgehakten zusammen nach „Erledigt“ gehen. Vorher rutschte er
  sofort ans Ende seiner Gruppe. Gilt auch für zusammengefasste Zeilen und Kaufprodukte („1 Bio-Zitrone“ bleibt über
  „2 Zitronen“). Aus „Erledigt“ zurückgeholt, steht er wieder am alten Platz. Neue Einträge stehen oben in ihrer
  Gruppe, Zutaten eines Rezepts in der Reihenfolge des Rezepts; eine zusammengefasste Zeile bleibt am Platz ihres
  ältesten Eintrags (Nr. 256). F55: Im Blatt „Eintrag
  bearbeiten“ (lange drücken) steht „Aus dem Rezept“ bzw. „Aus den Rezepten“ mit je einer Zeile pro Rezept. Ein Tipp
  öffnet das Rezept, Zurück führt auf die Liste im selben Reiter. Gelöschte Rezepte und selbst eingetippte Einträge
  haben keinen Bereich (Nr. 257).
- **Angaben ergänzen, Paket 41 (F57 vom 22.12.2026)** (Branch `claude/recipe-gaps-1797931603`, Nr. 258). Unter „Mehr“
  steht nach „Neu importiert“ die Karte „Angaben ergänzen“ mit der Zahl der Rezepte, bei denen etwas fehlt: Ernährung
  („Ernährung prüfen“), Landesküche, Gerichtart, Foto, eine nicht zugeordnete Zutat oder eine geratene Menge. Die Seite
  filtert oben nach Angabe; Ernährung, Küche und Gerichtart werden in einem kleinen Blatt direkt gesetzt, Foto, Zutaten und
  Menge im Editor („Im Editor öffnen“ springt an die Stelle, nach dem Speichern zurück in die Liste). „Fehlt nichts“ hakt eine
  Angabe für das Rezept ab (neues Feld `gapsDismissed`, synchronisiert), nach jeder Änderung steht „Rückgängig“ da. Damit
  fünf Karten auf „Mehr“ ohne Scrollen passen, sind die Karten etwas flacher (56 statt 64 px, halbe Karten 48 px) und die
  Abstände etwas kleiner. Auf dem Handy noch nicht geprüft (Punkte 147–149).
- **Zählwörter vor Zahlen im Schritt, Paket 42 (F58 vom 22.12.2026)** (Branch `claude/step-counters-1797936122`,
  Nr. 259). Im Kochmodus gilt eine Zahl hinter „Variante“, „Teig“, „Blech“, „Topf“ und ähnlichen Wörtern nicht mehr als
  Menge der nächsten Zutat: „Für Variante 1 Kakaopulver sieben“ zeigt die 25 g aus der Liste, und „Variante 1“ bleibt
  beim Ändern der Portionen stehen. Zahlen mit Einheit und nach einem Artikel („Für den Teig 2 Eier“) bleiben Mengen
  (Punkt 151).
- **Startseite, Eier, KI-Chat, Paket 43 (Wünsche vom 22.12.2026)** (Branch `claude/gracious-einstein-htpbpo`, Nr. 260–263).
  Die Suche ist ein Symbol oben rechts und öffnet das Feld erst beim Antippen (Nr. 260). Wo das Suchfeld war, stehen
  Reiter für die Gerichtarten mit Anzahl, der gewählte gilt auch bei Zufall und Reste (Nr. 261). Auf der Einkaufsliste
  zählen „1 Ei“ und „3 Stk. Eier“ zusammen (Nr. 262). Beim KI-Chat-Import steht „Aus Zwischenablage einfügen“ über dem
  Feld (Nr. 263). Auf dem Handy noch nicht geprüft (Punkte 152–154).
- **Befehl `/whats-new`, Paket 44 (22.12.2026)** (PR #68). In jedem Chat mit diesem Repository fasst `/whats-new` auf
  Deutsch und ohne Fachwörter zusammen, was sich an der App seit einem Zeitpunkt geändert hat (gemergte PRs, neue
  Entscheidungen, neue Handy-Prüfpunkte). An der App selbst ändert sich nichts.
- **Wochenplan, Paket 45 (feedback.md Nr. 9 vom 22.12.2026)** (Branch `claude/meal-plan-1797940848`, Nr. 264–267).
  Neuer sechster Eintrag „Plan“ in der Leiste unten, direkt nach „Rezepte“. Montag bis Sonntag stehen untereinander, jeder
  Tag mit Frühstück, Mittagessen und Abendessen, heute ist umrandet; Pfeile blättern frei, „Diese Woche“ führt zurück. Das
  Plus einer Mahlzeit öffnet die Rezeptsuche, eingetippter Text lässt sich ohne Rezept eintragen („Reste“); mehrere Einträge
  je Mahlzeit. Auf der Rezeptseite steht „In den Wochenplan“ unter „Weitere Aktionen“ (Tag, Mahlzeit, Portionen). Ein Tipp
  auf einen Eintrag: Portionen, „Rezept öffnen“, „Verschieben“, „Löschen“ mit „Rückgängig“. „Woche auf die Einkaufsliste“
  zeigt die Rezepte ab heute mit Häkchen, rechnet die Portionen um und markiert schon gesetzte (Nr. 266). Ein Datensatz je
  Eintrag in `mealPlan` (Nr. 264); eine ältere App auf dem anderen Handy lässt die Einträge in Ruhe, zeigt sie aber nicht.
  Die Leiste hat feste Pixel-Abstände, damit sechs Wörter bei 200 % auf 360 px passen; bei Standardschrift ist sie gleich
  breit wie vorher (Nr. 267). Auf dem Handy noch nicht geprüft (Punkte 155–158).
- **„Neu in reciP“, Paket 46 (Wunsch vom 22.12.2026)** (Branch `claude/changelog-1797942345`, Nr. 268). Nach einem
  Update erscheint auf der Startseite einmal das Blatt „Neu in reciP“ mit den neuen Einträgen (höchstens drei, sonst
  darunter „Alle Änderungen“). Nicht im Kochmodus, nicht während des Onboardings und nicht, solange die Import-Warteschlange
  arbeitet. Der App-Stand ganz unten auf „Einstellungen“ öffnet die Seite mit allen Änderungen; die Zeile sieht aus wie
  vorher. Die Einträge stehen in `apps/web/src/i18n/de/changelog.ts`, Anfangsbestand Pakete 25–45. Nach einer
  Neuinstallation und beim ersten Update auf diesen Stand erscheint nichts, das Blatt kommt erst mit dem nächsten Paket,
  das einen Eintrag ergänzt. Auf dem Handy noch nicht geprüft (Punkte 163–164).
- **Vier weitere Farbschemata, Paket 47 (F59 vom 22.12.2026)** (Branch `claude/color-schemes-1797945777`, Nr. 269–270). Unter
  „Darstellung“ stehen zusätzlich Fjord (Natürlich), Leinen (Schlicht), Veilchen und Mandarine (Bunt), jeweils hell und
  dunkel, zusammen zehn. Die sechs bisherigen und der Standard (Wald) sind unverändert (Nr. 269). Bei großer Schrift stehen
  die Farbkarten untereinander, damit jeder Name in seine Karte passt; bei normaler Schrift bleiben es zwei Spalten mit
  gleichem Abstand (Nr. 270). Mit diesem Paket erscheint „Neu in reciP“ nach dem Update zum ersten Mal. Auf dem Handy noch
  nicht geprüft (Punkte 166–167).
- **Eigene Farbpaletten, Paket 48 (F60, F63 vom 22.12.2026)** (Branch `claude/custom-palettes-1797947426`, Nr. 271–274). Unter
  „Darstellung“ gibt es nach „Bunt“ die Gruppe „Eigene“ mit „Palette anlegen“. Man wählt eine Hauptfarbe, die drei anderen
  schlägt reciP vor (jede änderbar): 24 Farbfelder, Regler oder ein Farbcode. Die Vorschau in hell und dunkel bleibt
  oben stehen. reciP leitet alle übrigen Farben ab und hält die Kontraste ein (Nr. 271); bei sehr hellen Farben wie Gelb
  erscheint die Wahl zwischen dunklerer Farbe und dunklen Knöpfen (Nr. 272). Paletten werden synchronisiert, die Auswahl
  bleibt je Handy; eine ältere App zeigt sie nicht und lässt sie in Ruhe (Nr. 273). Ändern und Löschen über den Stift an der
  Karte, höchstens 12; eine gelöschte Palette bleibt auf dem Handy, das sie benutzt, bis dort ein anderes Schema gewählt wird
  (Nr. 274). Die Farben der zehn festen Schemata sind unverändert. Die Farbkarten stehen
  enger, drei je Reihe (F63, Nr. 277). Auf dem Handy noch nicht geprüft (Punkte 168–173, 178).
- **Lange Wörter bei großer Schrift, Paket 49 (F61 vom 22.12.2026)** (Branch `claude/large-text-words-1797946840`, Nr. 275).
  Mit großer Schrift brechen lange Wörter im Kochmodus, auf der Rezeptseite und in der Vorschau des Editors mit Trennstrich
  um, statt über den Rand zu laufen. Unter „Dafür brauchst du“ rutscht die Menge unter den Namen, wenn der Platz fehlt, bei
  den Notizen der Knopf „Hinzufügen“ unter das Feld. In der Ansicht „Liste“ zeigt der Titel dann bis zu drei Zeilen.
  Mit der Standard-Schriftgröße sieht alles aus wie vorher (Screenshot-Vergleich mit `main`). Auf dem Handy noch nicht geprüft (Punkt 176, danach Punkt 2 erneut).
- **Reste bei großer Schrift und Knöpfe bei den Schrittfotos, Paket 50 (F62 vom 22.12.2026)** (Branch `claude/large-text-leftovers-1797947959`,
  Nr. 276). Im Editor stehen bei „Fotos zu den Schritten“ die Knöpfe zum Tauschen, Zuschneiden und Löschen unter dem Text,
  auf allen Handys und bei jeder Schriftgröße. Mit großer Schrift passen außerdem das Schild „Pescetarisch“ in der
  Rezeptliste (auch im Auswahlmodus und in Sammlungen), der Rezepttitel (mit Trennstrich), die Portionen-Auswahl neben
  „Zutaten“ und die Überschrift am Ende des Kochmodus. Sonst sieht mit der Standard-Schriftgröße alles aus wie vorher
  (Screenshot-Vergleich). Auf dem Handy noch nicht geprüft (Punkt 177).
- **Läden nach Zahl der Einträge, Paket 51 (F64 vom 22.12.2026)** (Branch `claude/store-tab-order-1797951561`, Nr. 278). Auf der
  Einkaufsliste stehen nach „Alle“ die Reiter mit den meisten offenen Einträgen vorn, „Ohne Laden“ wird mitsortiert.
  Sortiert wird nur beim Öffnen der Liste, beim Abhaken bleiben die Reiter an ihrem Platz. Die Reihenfolge im Blatt „Läden“
  gilt bei gleicher Anzahl. Die Meldung mit „Rückgängig“ nach dem Löschen eines Ladens steht jetzt unten im Blatt „Läden“,
  vorher war sie verdeckt. Auf dem Handy noch nicht geprüft (Punkte 119, 179).
- **Zutaten je Schritt, Paket 52 (F65–F68 vom 22.12.2026)** (Branch `claude/step-sections-1797965490`, Nr. 279–281). Steht eine Zutat
  in mehreren Abschnitten („Für den Teig“, „Für den Guss“), zeigt der Kochmodus die aus dem passenden Abschnitt. Ist
  unklar, welcher gemeint ist, stehen beide mit ihrem Abschnitt da; nennt der Schritt selbst eine Menge, steht nur diese. Mengen im Text gehen auch dann mit den Portionen
  mit. „Während die Kartoffeln backen, …“ zeigt keine Kartoffeln mehr, bei „etwas Öl“ steht nur der Name.
  Zutatenzeilen wie „4 mittelgroße bis große Kartoffeln“ und „3 kleine, feste Tomaten“ werden richtig gelesen; in
  gespeicherten Rezepten nach einmal „Bearbeiten“ und „Speichern“. Auf dem Handy noch nicht geprüft (Punkte 180, 181).
- **Prompt für den KI-Chat, Paket 53 (F69 vom 22.12.2026)** (Branch `claude/chat-prompt-1797965690`, Nr. 282). Der Prompt unter
  „Aus KI-Chat einfügen“ verlangt in jedem Schritt die Zutaten mit der Menge, die dort gebraucht wird, und bei mehreren
  Zutatengruppen die Gruppe dazu. Damit stimmt „Dafür brauchst du“ im Kochmodus auch bei verteilten Zutaten. Die KI wählt
  außerdem immer eine Gerichtart und eine Küche aus den Listen von reciP; nennt die Antwort genau eine, gilt sie ohne
  weitere Prüfung. Gespeicherte Rezepte und die anderen Import-Wege bleiben gleich. Der Prompt muss neu kopiert werden. Mit
  echten Chat-Antworten noch nicht geprüft (Punkt 182).
- **Mehrzahl im Schritt, Paket 54 (F70 vom 22.12.2026)** (Branch `claude/step-plurals-1797968473`, Nr. 283). Änderst du die Portionen, geht
  im Schritt das Wort nach der Zahl mit: „2 Zwiebeln“ statt „2 Zwiebel“, „1 Ei“ statt „1 Eier“, „2 Dosen Tomaten“, auch
  „2 große Eier“ und „mit 2 Eiern“. Kennt reciP die Form nicht sicher, bleibt das Wort wie im Rezept. In der
  Zutatenliste der Rezeptseite und unter „Dafür brauchst du“ gehen die Namen ebenso mit. Was auf die Einkaufsliste kommt,
  ist unverändert. Auf dem Handy noch nicht geprüft (Punkt 183).
- **Arbeitsablauf in Runden, Paket 55 (23.12.2026)** (Nr. 284). Nur Doku, an der App ist nichts geändert. Der Stand
  steht in `status.md`, die Regeln in `CLAUDE.md`, die Handy-Prüfungen auf der privaten Seite „reciP prüfen“.
- **Befehl `/runde`, Paket 56 (23.12.2026)** (Nr. 285). An der App ist nichts geändert. In einem neuen Chat `/runde`
  tippen, dann liest Claude den Stand und die Prüfseite und schlägt den Rundenplan vor.
- **Sicherung teilen, Paket 57 (23.12.2026)** (Nr. 286). „Datei teilen“ unter „Daten sichern“ schlug auf Android fehl,
  weil Chrome keine `.json`-Dateien teilt. Geteilt wird jetzt eine Textdatei (`.txt`) mit demselben Inhalt, „Datei
  importieren“ nimmt beide. Der Download bleibt `.json`. Auf dem Handy noch nicht geprüft (Punkt 21).
- **Wischen auf der Einkaufsliste, Paket 58 (Prüfpunkt 90, 23.12.2026)** (Branch `claude/shopping-swipe-1798020168`, Nr. 287). Beim
  Wischen nach links bleibt der Eintrag stehen, rechts erscheint der Papierkorb; vorher war der Name aus dem Bild geschoben.
  Auch schnelles Wischen wirkt. Nach dem Tippen auf den Papierkorb verschwindet der Eintrag sofort. Auf dem Handy noch
  nicht geprüft (Punkt 90 erneut).
- **Befehl heißt jetzt `/round` (23.12.2026)** (Nr. 288, vorher `/runde`). An der App ist nichts geändert.
- **Überschriften im Schritt, Paket 59 (F71, 23.12.2026)** (Branch `claude/sleepy-goodall-famwve`, Nr. 289). „Für Pasta und
  Gemüse“ am Anfang eines Schritts zeigt im Kochmodus nicht mehr die Pasta an. Nudelwasser aus der Zutatenliste steht nicht
  mehr doppelt da, und die Menge vor „Zitronensaft oder Apfelessig“ ändert sich mit den Portionen. Auf dem Handy noch nicht
  geprüft (Punkt 186).
- **Prompt für den KI-Chat, Paket 60 (F72, 24.12.2026)** (Branch `claude/sleepy-goodall-famwve`, Nr. 290). Die KI nennt die
  Zutatengruppe im Schritt nur noch, wenn dieselbe Zutat in mehreren Gruppen steht. Der Prompt muss dafür neu kopiert werden.
  Mit einem echten KI-Chat noch nicht geprüft (Punkt 187).

## Fertig, aber noch nicht in `main`

Nichts.

## Was offen ist

1. **Rest der Feedback-Runde (Texterkennung beim Foto- und Screenshot-Import).** Alle drei Punkte brauchen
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
     echten Fotos sammeln (Prüfpunkt 12), dann entscheiden.
2. **Balkenfarbe unten:** vom Nutzer so akzeptiert (Entscheidung vom 21.12.2026, Nr. 246). Die Prüfzeile hat die
   richtige Farbe gemeldet; Chrome behält für die installierte App vermutlich die helle (nicht belegt). Gewünscht ist gar kein Balken wie auf dem iPhone
   (Edge-to-Edge): warten auf Chrome (Nr. 236). Die Prüfzeile ist entfernt, der App-Stand steht unten auf „Einstellungen“
   (Nr. 254).
3. **KptnCook-Import (Paket A, PR #19 in `main`):** Texterkennung repariert mehr Lesefehler (Nr. 130).
   Einzelne KptnCook-Links gehen an den Import-Dienst (Nr. 131–133). Prüfwerkzeug unter Einstellungen →
   Import-Dienst → „Aufbau einer Rezeptseite prüfen“ (Nr. 134). Die geteilte Seite enthält ein JSON-LD-Rezept
   mit Zutaten und Schritten samt Fotos, das der Import liest (Nr. 135). Die Seite zeigt nur die ersten
   Schritte; solche Rezepte tragen unter „Neu importiert“ den Hinweis „Schritte unvollständig“ (Nr. 136). Die
   fehlenden Schritte lassen sich jetzt gleich beim Link-Import aus Screenshots anhängen (Nr. 177–181).
   Entscheidungsnummern 130–139 gehören zu Paket A.
4. **F17, Mengen aus der KptnCook-Zutatenleiste unter einem Schritt:** zurückgestellt. Vor einer Umsetzung prüfen, ob die
   geteilte KptnCook-Seite Zutaten pro Schritt enthält (Prüfwerkzeug „Aufbau einer Rezeptseite prüfen“).
5. **Beobachtung im Kochmodus (vermutlich behoben mit Paket 52, Nr. 279):** „Dafür brauchst du“ zeigte bei einem Schritt mit „4 EL Olivenöl“ zwei
   Zeilen Olivenöl (5 EL und 4 EL). Wahrscheinlich stand Olivenöl in zwei Abschnitten der Zutatenliste. Prüfpunkt 180.
6. **Ohne Änderung abgeschlossen:** F43: Nach einer Neuinstallation fehlte reciP in der App-Übersicht des Handys; ein
   Neustart des Handys hat es behoben. F49: Beim KptnCook-Import ragt der Nummernkreis unten ins Schrittfoto; der Nutzer
   hat eine Änderung abgelehnt, das bleibt so.

## Auf dem Handy prüfen (Haken = auf dem Handy geprüft oder entfallen)

**Archiv. Ab 23.12.2026 wird diese Liste nicht mehr gepflegt.** Es gilt die private Prüfseite „reciP prüfen“ (siehe
[`status.md`](status.md)); neue Prüfungen kommen nicht mehr hierher. Die Haken zeigen, was bis zum 23.12.2026 geprüft oder
entfallen war.

Punkte mit der größten Systemschrift sind erst ab Paket 31 (Nr. 247) auf dem Gerät sinnvoll: Vorher kam die
Schriftgröße des Handys gar nicht in reciP an. Sie tragen deshalb den Hinweis „ab Paket 31“.

**Darstellung**

- [ ] 1. Untere Leiste: Unter jedem Symbol steht ein Wort. Alles lesbar, nichts abgeschnitten? (U33)
- [ ] 2. Größte Systemschrift am Handy einstellen: Editor, Kochmodus mit zwei Timern und untere Leiste
  ansehen. Läuft etwas über den Rand? (U21) (ab Paket 31)
  Gemeldet am 22.12.2026: Etwas läuft über den Rand (F61). Nach Paket 49 erneut prüfen, zusammen mit Punkt 176.
- [x] 3. Unterer Balken der installierten App: siehe Punkte 94–97 (Paket 23). – entfällt, Balken bleibt (Nr. 246)

**Bedienung**

- [ ] 4. Tastatur offen (z. B. im Editor): Die Menüleiste unten verschwindet, das Formular springt nicht.
- [ ] 5. Zurück aus einem Rezept: Die Liste steht wieder an derselben Stelle, vor allem auf dem iPhone. (U22)
- [ ] 6. Sync-Fehler: Ein Tipp auf die Sync-Plakette öffnet ein Blatt mit der Ursache. (U24)

**Import**

- [x] 7. Kamera-Knopf in der installierten App öffnet die Kamera (Einzel- und Stapel-Import).
- [x] 8. Zuschneiden: Wischen auf dem Bild scrollt die Seite, nur Rahmen und Ecken verschieben den
  Ausschnitt. Dann „Ausschnitt übernehmen“ und „Rezept anlegen“: Hat das Rezept das Bild? Bei einer
  Fehlermeldung notieren, bei welchem Bild.
- [ ] 9. Screenshot mit unlesbarem Bruch: „Menge geraten“ steht in der Zutatenliste und im Kochmodus.
- [x] 10. Link teilen: Einen Text mit Link aus einer anderen App teilen. Wird der Link gefunden? (U13)
  Während des Ladens auf eine andere Seite wechseln: kein erzwungener Sprung in den Editor. (U16)
- [ ] 11. Screenshot aus Instagram oder TikTok: Namen, Likes und Hashtags werden ignoriert. (U15)
  Ohne Internet beim ersten Mal: Die Fehlermeldung der Texterkennung ist oben sichtbar. (U14)
  Stand 22.12.2026: Teil B vom Nutzer bestätigt (Texterkennung läuft ohne Internet; die Fehlermeldung beim allerersten
  Laden ohne Internet ist nicht geprüft und soll nicht wiederholt werden). Teil A nach Paket 32 erneut prüfen, siehe Punkt 124.
- [ ] 12. Kochbuchseiten fotografieren: einspaltig, zweispaltig (Zutaten neben Zubereitung), schräg oder mit
  Schatten, gewölbt an der Bindung, Zierschrift im Titel, Mengen mit Brüchen. Notieren, welche Zeilen
  falsch gelesen oder zugeordnet werden. Keine Fotos ins Repository legen.
- [x] 13. „Dauerhaft speichern“ in Chrome und Safari: Was antwortet der Browser? (U28)

**Startseite und Warteschlange (PR #17)**

- [x] 14. Startseite: Oben rechts stehen Ansicht, Stift („Rezept erstellen“) und Plus („Rezept importieren“),
  die beiden letzten in derselben Farbe. Die Kacheln „Überrasch mich“ und „Was muss weg?“ sind weg. (Nr. 120)
  Überholt durch Punkt 24 (Kopfzeile seit Paket 1 ohne Wörter). – entfällt.
- [ ] 15. Auswahlmodus: Zwei Rezepte auswählen, auf den roten Mülleimer tippen. Kommt die Rückfrage, endet
  danach die Auswahl, und holt „Rückgängig“ beide zurück? Passt die Leiste in eine Zeile, auch mit großer
  Systemschrift? (Nr. 121) (ab Paket 31)
- [x] 16. Mehrere Links importieren: Während des Imports steht „x von y fertig“, danach das Ergebnis
  („2 importiert · 1 zu prüfen“) mit „Neu importiert“. Ein einzelner Link zeigt keinen Zähler. (Nr. 122)

**Paket 5 (PR #23)**

- [x] 17. Rezeptseite: „Bearbeiten“ unter dem Titel, unter dem Einkaufskorb steht „Einkaufsliste“. (Nr. 146)
- [ ] 18. iPhone mit Stummschalter: Klingelt ein abgelaufener Timer, und wiederholt er sich? (Nr. 153)
- [ ] 19. iPhone: Langes Drücken auf ein Rezept startet die Auswahl, kein Safari-Menü. (Nr. 164)
- [ ] 20. Einkaufsliste mit Sync: Wolken-Symbol bei neuen Einträgen, nach dem Sync weg; „von …“ bei Einträgen
  vom anderen Handy; Überschriften nach Kategorie. (Nr. 149, 162)
- [ ] 21. Einstellungen → Daten sichern → „Daten exportieren“: Wo liegt die Datei, klappt „Datei teilen“? (Nr. 160)
- [x] 22. Mehr → Hilfe: Stimmt alles, fehlt etwas? (Nr. 159)

**Mengen im Schritt**

- [x] 23. Kochmodus bei einem Rezept, dessen Schritt nur einen Teil einer Zutat nennt (z. B. KptnCook):
  Steht unter „Dafür brauchst du“ die Menge aus dem Schritt mit „von …“? Portionen ändern: Gehen Text und
  Anzeige gemeinsam mit? Falsch erkannte Zahlen bitte mit dem Schritt-Text notieren. (Nr. 166, 167)

**Startseite, Paket 1 vom 13.12.2026**

- [x] 24. Kopfzeile der Startseite auf einem schmalen Handy (360 px) und mit größter Systemschrift: Vier
  Symbol-Knöpfe ohne Wörter (Lupe, Ansicht, Stift, Plus), Begrüßung und reciP lesbar, nichts über dem Rand? (Nr. 168, 260) (ab Paket 31)
- [ ] 25. Ansicht-Knopf viermal tippen: Raster, Liste, Kompakt, Nur Text. App schließen und neu öffnen: Ist die
  letzte Ansicht noch da? Stern und langes Drücken funktionieren in jeder Ansicht. (Nr. 170)
- [x] 26. „Nur Text“ mit größter Systemschrift: Sind Titel und Zeit lesbar, und trifft man die Zeilen sicher? (Nr. 170) (ab Paket 31)
- [x] 27. Auswahlmodus mit größter Systemschrift: X, Zähler und „Alle auswählen“ ohne Überlappung (darf zweizeilig
  werden). Suche über die Lupe öffnen und etwas eingeben, „Alle auswählen“: Werden nur die gefundenen Rezepte ausgewählt? (Nr. 169, 171) (ab Paket 31)

**Link und Screenshots**

- [x] 28. Echten KptnCook-Link teilen oder einfügen. Der Bereich „Screenshots hinzufügen“ ist offen, der Import
  startet nicht von selbst. 2–3 Screenshots der fehlenden Schritte hinzufügen (ruhig mit dem letzten Schritt
  der Seite am Anfang), „Importieren“. Unter „Zeilen zuordnen“ stehen die Link-Schritte grau oben, Zutatenzeilen
  auf „Ignorieren“. Unter „Neue Schritte“: Ist die Reihenfolge richtig, und steht kein Schritt doppelt? Nach dem
  Speichern im Editor prüfen: alle Schritte da, Fotos der ersten Schritte noch an ihrem Platz, Hinweis
  „Aus Bildern erkannt – Text prüfen“ statt „Schritte unvollständig“. Doppelte oder fehlende Schritte bitte mit
  dem Text notieren. (Nr. 177–181)

**Profilbilder und „Mehr“, Paket 2 vom 13.12.2026**

- [x] 29. Installierte App: Einstellungen → Profil → „Foto aufnehmen“ öffnet die Frontkamera, „Bild wählen“ die
  Galerie (auf dem iPhone bietet die Auswahl auch die Kamera an). Rahmen verschieben, „Bild übernehmen“: Ist das
  Bild in „Mehr“ oben rechts und in der Begrüßung der Startseite? (Nr. 172)
- [ ] 30. Zweites Handy nach dem Sync: Das Bild vom ersten Handy erscheint dort nicht, auch nicht nach
  „Daten importieren“ einer Sicherung. Dort kann man eigene Bilder setzen. (Nr. 172)
- [ ] 31. „Mehr“ auf dem Pixel 9 und dem iPhone: Alles ohne Scrollen sichtbar, auch „Zuletzt gesichert am …“
  über der Leiste? Plakette bei „Neu importiert“, wenn ein Rezept wartet? (Nr. 174–176)
- [ ] 32. „Mehr“ mit größter Systemschrift: Brechen die halben Karten Einstellungen und Hilfe sauber um, und
  stehen Sync-Stand und Profilbild lesbar unter dem Titel? (Nr. 173, 175) (ab Paket 31)
- [ ] 33. Farben der runden Symbole in allen Farbschemata hell und dunkel ansehen: Wirkt etwas zu blass oder
  zu grell? (Nr. 175)

**Darstellung, F8 und F9 vom 13.12.2026**

- [ ] 34. Größte Systemschrift: „Per Link importieren“, Einstellungen, eine Einstellungs-Unterseite und „Zuletzt gelöscht“
  öffnen. Steht die erste Titelzeile mittig neben dem Zurück-Pfeil, und laufen lange Titel sauber in die nächste
  Zeile? (Nr. 182) (ab Paket 31)
- [ ] 35. Rezept mit Foto und eins ohne Foto öffnen, einmal in der installierten App und einmal im Browser-Tab: Geht das
  Foto bis an die Ränder und oben bis unter die Statusleiste? Sind Zurück, Stern, Teilen und „Weitere Aktionen“ frei
  von der Statusleiste, gut zu sehen und zu treffen, auf hellen und dunklen Fotos und im hellen und dunklen Modus?
  Mit laufendem Timer: Beginnt das Foto unter der Timer-Leiste, und sind die Knöpfe frei? (Nr. 183)

**Angefangene Imports**

- [ ] 36. Link-Seite und Screenshot-Import: 2–3 Screenshots hinzufügen. Steht der Knopf unten fest im Bild, ohne
  hochzuscrollen, und ist die Menüleiste weg? Mit größter Systemschrift: Passt der Text auf den Knopf? (Nr. 184) (ab Paket 31)
- [x] 37. Danach in eine andere App wechseln (gern länger, oder die App ganz schließen) und zurückkommen: Sind Link und
  Screenshots in der richtigen Reihenfolge wieder da, mit „Angefangener Import“? „Verwerfen“ leert die Seite. Während
  der Texterkennung wechseln: Startet die Erkennung beim Zurückkommen neu? (Nr. 185, 186)
- [x] 38. Mit gewählten Screenshots die Zurück-Taste des Pixel 9 (oder die Wischgeste vom Rand) benutzen: Kommt
  „Import verwerfen?“? „Behalten“ geht zurück, beim nächsten Öffnen ist alles noch da; „Verwerfen“ löscht es. Nach dem
  Speichern eines Rezepts ist der Entwurf weg. (Nr. 187) Die Frage kam zu spät (F47); nach Paket 33 siehe Punkte 126–128. – entfällt, ersetzt durch 126–128.

**KptnCook-Fotos**

- [ ] 39. Dasselbe KptnCook-Rezept wie im Feedback vom 13.12.2026 löschen und neu importieren: Link und die beiden langen Screenshots. Nach dem
  Speichern im Editor prüfen: Hat jeder Schritt 4–9 das Foto, das in KptnCook direkt über seiner Nummer steht, und Schritt 6 keins?
  Fehlt keine Zeile, vor allem am Anfang von Schritt 6? Steht kein Schritt doppelt? Stimmen die Zutaten? Falsche oder
  fehlende Fotos bitte mit der Schrittnummer notieren. (Nr. 189–193)
- [ ] 40. Ein anderes Rezept nur über den Screenshot-Import: Unter „Fotos“ sollten nur echte Fotos stehen, jeweils beim Schritt
  darunter; Flächen ohne Foto oder Ausschnitte mit Text dürfen nicht dabei sein. (Nr. 190, 191)

**Auswahlmodus, Paket 7 vom 13.12.2026 (PR #31)**

- [ ] 41. Startseite, „Auswählen“, alle vier Ansichten durchgehen, einmal mit normaler und einmal mit größter Systemschrift:
  Sind die Kreise rund? In Liste, Kompakt und Nur Text stehen sie links vor der Zeile, im Raster auf dem Foto. Ausgewählt
  ist der Kreis gefüllt. (Nr. 194) (ab Paket 31)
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

**Doppelter Import, F13**

- [ ] 46. Dasselbe KptnCook-Rezept zweimal aus KptnCook teilen (zwei verschiedene Kurzlinks). Das erste Mal importieren und im
  Editor „Übernehmen“, dann als Favorit markieren, bewerten und in eine Sammlung legen. Das zweite Mal: Steht „Schon in deinen
  Rezepten“ oben direkt unter dem Link-Feld, bevor die Texterkennung startet? „Verwerfen“: nichts ändert sich. Noch einmal teilen,
  „Überschreiben“: Öffnet sich der Editor mit den neuen Schritten, und ist das Rezept danach nur einmal da, weiter Favorit, bewertet
  und in der Sammlung? (Nr. 196–198)
- [ ] 47. Ein Rezept importieren und unter „Neu importiert“ liegen lassen, dann denselben Link noch einmal importieren: Keine
  Warnung, und danach steht es nur einmal unter „Neu importiert“. (Nr. 196)

**Paket 11, F18–F20 vom 13.12.2026 (PR #38)**

- [x] 48. Kochmodus öffnen, einen Timer starten, im ersten Schritt auf den Pfeil links tippen: Öffnet sich die Rezeptseite, und
  läuft der Timer oben weiter? In späteren Schritten geht der Pfeil wie bisher einen Schritt zurück. (Nr. 210)
- [ ] 49. Startseite mit vielen Rezepten, „Auswählen“, in allen vier Ansichten ganz nach unten scrollen, einmal mit normaler und
  einmal mit größter Systemschrift: Steht das letzte Rezept ganz über der Leiste mit „Zu Sammlung hinzufügen“? Überlappen sich
  Zeilen mit großer Schrift? Rezeptseite ganz nach unten: Ist alles über „Jetzt kochen“ lesbar? (Nr. 211) (ab Paket 31)
- [x] 50. Ein KptnCook-Rezept mit Kochwasser im Kochmodus Schritt für Schritt durchgehen: Steht Wasser (und Salz bei
  „Salzwasser“) unter „Dafür brauchst du“ ohne Menge, und fehlt Wasser bei „unter fließendem Wasser waschen“? Nennt ein Schritt
  eine Menge („100 ml Wasser angießen“), steht die Menge da. Falsch erkannte Schritte bitte mit dem Text notieren. (Nr. 212)
- [x] 51. Ein Nudelrezept im Kochmodus: „Nudeln in Salzwasser kochen“ zeigt Nudeln mit Menge, Wasser und Salz ohne Menge;
  „etwas Nudelwasser zugeben“ zeigt Wasser ohne Menge. (Nr. 212)
- [x] 52. Ein Reis- oder Couscous-Rezept im Kochmodus: Beim Schritt mit Reis und Wasser steht das Wasser mit Menge, Salz aus
  „Salzwasser“ ohne Menge. (Nr. 212)

**Paket 13, F23 vom 14.12.2026 (PR #39)**

- [x] 53. Ein KptnCook-Rezept mit Schrittfotos auf dem Pixel 9 im Kochmodus durchgehen, mit normaler Systemschrift: Stehen Text
  und alle Zutaten unter „Dafür brauchst du“ ohne Scrollen auf dem Bildschirm, und ist das Foto so groß wie der übrige Platz
  erlaubt? Bei langen Schritten steht stattdessen ein kleines Vorschaubild neben dem Text. (Nr. 215)
- [ ] 54. Dasselbe mit der größten Systemschrift: Text und Zutaten ohne Scrollen, wo es passt; sonst lässt sich der Schritt
  scrollen und das Foto ist ein Vorschaubild. Läuft etwas über den Rand? (Nr. 215) (ab Paket 31)
- [x] 55. Auf Foto oder Vorschaubild tippen: Zeigt es das ganze Foto über dem ganzen Bildschirm? „Foto schließen“ und die
  Zurück-Taste des Handys führen zum Schritt zurück, nicht aus dem Kochmodus. (Nr. 215)
- [x] 56. Einen Timer starten und Punkte 53–55 wiederholen: Mit der Timer-Leiste oben bleiben Text, Zutaten und „Weiter“
  sichtbar, das Foto wird kleiner oder zum Vorschaubild. (Nr. 215)

**Paket 12, F21 und F22 vom 14.12.2026 (PR #40)**

- [ ] 57. Ein KptnCook-Rezept, das schon importiert ist, mit Link und Screenshots der fehlenden Schritte neu importieren und
  „Überschreiben“ wählen. Im Editor prüfen: Beginnt das Rezept mit dem ersten echten Schritt, ohne „Alles parat?“ und ohne das
  Foto aller Zutaten? Hat es einen Schritt weniger als KptnCook (dort zählt „Alles parat?“ als Schritt 01)? (Nr. 213, 214, 219)
- [ ] 58. Im selben Rezept: Stehen Schritte mit mehreren Sätzen ganz in einem Schritt, nicht auf zwei verteilt? Hat jeder Schritt
  das Foto, das in KptnCook über ihm steht? Geteilte oder verschmolzene Schritte bitte mit dem Text und der Schrittnummer notieren.
  (Nr. 214, 189)
- [ ] 59. Ein anderes Rezept nur über den Screenshot-Import: Unter „Zeilen zuordnen“ und danach im Editor prüfen, ob die Schritte
  wie in der Vorlage getrennt sind und mehrsätzige Schritte zusammenbleiben. (Nr. 214)

**Paket 15, F27 vom 14.12.2026 (PR #41)**

- [ ] 60. Startseite, „Auswählen“, nacheinander alle vier Ansichten (Raster, Liste, Kompakt, Nur Text), jeweils ein Rezept
  antippen: Liegt der Rahmen nur um das Foto bzw. Vorschaubild (bei „Nur Text“ farbiger Hintergrund), hat der Text Abstand zum
  Rahmen, und verschiebt sich beim Antippen nichts? Dasselbe mit der größten Systemschrift. (Nr. 217) (ab Paket 31)

**Paket 14, F25 und F26 vom 14.12.2026 (PR #42)**

- [ ] 61. Dasselbe KptnCook-Rezept wie bei F25 mit demselben Link und denselben Screenshots neu importieren und
  „Überschreiben“ wählen. Hat der Schritt mit der hellen Creme in der Glasschüssel (KptnCook 15, in reciP 14) sein Foto, und
  hat der nächste Schritt (KptnCook 16) sein eigenes? (Nr. 216)
- [ ] 62. Im selben Rezept: Hat jeder Schritt das Foto, das in KptnCook über ihm steht, und keiner ein fremdes? (Nr. 216, 193)
- [ ] 63. Im selben Rezept im Kochmodus: 16 Schritte, und jeder reciP-Schritt n ist KptnCook-Schritt n + 1, weil
  „Alles parat?“ fehlt. Kein Schritt ist mit dem nächsten verschmolzen oder geteilt. (Nr. 219, 213)

**Paket 16, F24, F29 und F30 vom 14.12.2026 (PR #43)**

- [ ] 64. KptnCook-Link mit Screenshots, die mit einem Schritt beginnen, den der Link schon hat: Unter „Zeilen zuordnen“ tragen
  die Zeilen dieses Schritts ein graues Schild „Im Link“ statt „Zubereitung“, der Text ist blass, nicht durchgestrichen. Eine
  solche Zeile antippen und „Zubereitung“ wählen: Steht der Schritt danach unter „Neue Schritte“? (Nr. 218)
- [ ] 65. Ein Rezept nur über den Screenshot-Import, mit Screenshots ab „Alles parat?“ und ohne Titel darauf: Fehlt der erste
  Schritt nicht, und ist der Titel leer? Dasselbe als Link mit Screenshots: Steht der erste Schritt unter „Neue Schritte“, wenn
  der Link ihn nicht hat? (Nr. 220)
- [ ] 66. Ein Rezept, in dem eine Schrittzeile mit einer Zeitangabe beginnt (Zeilenumbruch vor „40 Minuten backen.“): Steht die
  Zeile unter „Zeilen zuordnen“ als „Zubereitung“, und ist der Schritt im Editor vollständig? (Nr. 221)

**Paket 17, F28 vom 14.12.2026 (PR #44)**

- [ ] 67. Ein KptnCook-Rezept mit orangefarbener Zeit („1 min“ mit Uhr-Symbol) in einem Schritt, der nur in den Screenshots
  steht, mit Link und Screenshots neu importieren und „Überschreiben“ wählen. Steht die Zeit im Schritt-Text, ohne „©“ oder „®“
  dahinter, und zeigt der Kochmodus bei diesem Schritt den Timer-Knopf? Fehlen in anderen Schritten Wörter, die vorher da waren?
  (Nr. 222)

**Paket 18, F31 vom 15.12.2026 (PR #45)**

- [x] 68. Ein Rezept in der ChatGPT-App besprechen. In reciP unter Import → „Aus KI-Chat einfügen“ auf „Prompt kopieren“
  tippen (Meldung „Kopiert“), den Prompt in ChatGPT einfügen und senden. Den Codeblock der Antwort kopieren, in reciP auf
  „Aus Zwischenablage einfügen“ tippen (oder lange ins Feld drücken) und „Importieren“. Im Editor prüfen: Titel, Portionen,
  Zeiten, Zutaten mit Mengen und Gruppen („Für den Teig:“ als Überschrift), jeder Schritt einzeln und ohne Nummer, Quelle
  „KI-Chat“. Dasselbe mit Gemini oder Claude. Abweichungen bitte mit dem Text der Antwort notieren, die Antwort nicht ins
  Repository legen. (Nr. 223)
- [ ] 69. In der ChatGPT-App auf Android die Antwort mit Teilen → reciP schicken: Öffnet sich „Aus KI-Chat einfügen“ mit der
  Antwort im Feld, nicht der Link-Import? Antwortet der Chat mit Text statt Codeblock: Steht nach dem Import „Aus Text erkannt –
  Text prüfen“, und stimmt die Zuordnung ungefähr? (Nr. 223, 225)
- [ ] 70. Auf der Seite „Bild wählen“ und „Foto aufnehmen“ ausprobieren, einmal ohne und einmal mit Ausschnitt: Hat das Rezept
  danach das Foto? „Foto entfernen“ nimmt es wieder weg. Ein Bild zusammen mit Text an reciP teilen (wo die App das kann): Ist
  es als Rezeptfoto vorausgewählt? (Nr. 224)
- [ ] 71. Dasselbe Rezept ein zweites Mal importieren, nachdem das erste im Editor übernommen wurde: Kommt „Schon in deinen
  Rezepten“ mit „Überschreiben“ und „Verwerfen“? Liegt das erste noch unter „Neu importiert“, ersetzt der zweite Import es ohne
  Frage. (Nr. 223, 196)
**Nachtrag zu Paket 18, Nr. 226–227 (erst nach dem Merge)**

- [ ] 72. Ein Rezept per Link importieren, dessen Seite Zutatengruppen hat (etwa „Für den Teig:“, „Für die Soße:“): Stehen im
  Editor die Gruppen als Überschriften über ihren Zutaten, und fehlt keine Zutat? Steht „Zutaten“ oder „Zutaten für 4 Portionen“
  nicht mehr als unbekannte Zutat in der Liste? (Nr. 226)
- [ ] 73. In der ChatGPT-App einen Link auf das Gespräch teilen oder einfügen: Kommt im Link-Import die Karte „Link auf ein
  Gespräch im KI-Chat“, und führt der Knopf zu „Aus KI-Chat einfügen“? (Nr. 227)

**Paket 19, F32 vom 15.12.2026 (Nr. 228)**

- [ ] 74. Mehr → „Rezept importieren“ bzw. Plus auf der Startseite öffnen, in der installierten App und im Chrome-Tab: Sind alle
  sechs Arten und „Neu importiert“ ohne Scrollen zu sehen, und steht jede Beschreibung in einer Zeile? Dann die größte
  Systemschrift einstellen: Ist alles lesbar und läuft nichts über den Rand (Scrollen ist dort erlaubt)? (ab Paket 31)

**Paket 21, F34 vom 15.12.2026 (Nr. 231)**

- [ ] 75. In einer anderen App (Galerie, Browser, Chat) ein Bild kopieren. In reciP ein Rezept bearbeiten und beim Foto auf
  „Einfügen“ tippen: Kommt das Blatt zum Zuschneiden? Rahmen verschieben, „Ausschnitt übernehmen“, speichern: Ist der
  Ausschnitt das Rezeptfoto?
- [ ] 76. Dasselbe bei einem Schrittfoto: „Fotos zu den Schritten“ öffnen, beim Schritt auf das Bild-Symbol, dann „Einfügen“.
  Steht nach dem Speichern der Ausschnitt beim richtigen Schritt (Rezeptansicht und Kochmodus)?
- [ ] 77. Bei einem Rezept mit Foto „Zuschneiden“ tippen, einen kleineren Ausschnitt wählen und speichern: Ist das neue Foto
  zu sehen, auch auf dem zweiten Handy nach dem Sync? Dasselbe mit dem Zuschneiden-Symbol bei einem Schrittfoto.
- [ ] 78. Im Blatt zum Zuschneiden auf dem Bild wischen: Scrollt das Blatt, und lässt sich der Rahmen trotzdem an der Mitte
  und an den Ecken ziehen?
- [ ] 79. Pixel 9, Chrome: Fragt Chrome beim ersten „Einfügen“ nach der Erlaubnis für die Zwischenablage? Was passiert bei
  „Nicht zulassen“ (es sollte der Hinweis zum langen Drücken kommen)?
- [x] 80. iPhone: Was passiert bei „Einfügen“? Erwartet wird eine kleine Blase „Einfügen“ von iOS, nach dem Tipp darauf das
  Blatt zum Zuschneiden. Klappt das nicht: lange in ein Textfeld des Editors drücken, „Einfügen“ wählen – kommt das Blatt dann? – entfällt, die Punkte 110–112 prüfen dasselbe (seit Paket 29 mit eigenem Feld unter den Knöpfen, Nr. 245).

**Paket 20, F33 vom 15.12.2026 (Nr. 229–230)**

- [ ] 81. Ein importiertes Rezept bearbeiten. Stehen die Zutaten als Liste, jede mit Menge, Einheit und Name und darunter der
  Zutat aus dem Katalog oder „Nicht zugeordnet“? Eine Zutat antippen, Menge und Einheit ändern, „Übernehmen“: Stimmt die Zeile?
- [ ] 82. Eine falsch erkannte Zutat antippen, „Zuordnung ändern“, die richtige Zutat wählen, „Übernehmen“. Steht die neue
  Zuordnung unter der Zeile? Nach dem Speichern und erneutem Öffnen ist sie noch da. Bei einem Namen, den der Katalog schon
  kennt (etwa „Champignons“), sagt das Blatt, dass die Zuordnung nur für dieses Rezept gilt.
- [ ] 83. Eine Zutat löschen und im Hinweis unten „Rückgängig“ tippen: Ist sie wieder an ihrer Stelle? Eine Zutat und eine
  Überschrift hinzufügen, eine Zeile mit den Pfeilen verschieben, auch über eine Überschrift hinweg. Speichern.
- [ ] 84. Danach Rezeptansicht und Kochmodus ansehen: Stehen Mengen, Gruppen und Reihenfolge so wie im Editor? Zählt die
  neu zugeordnete Zutat auf der Einkaufsliste unter dem richtigen Namen?
- [ ] 85. Größte Systemschrift: Sind Zeilen und Pfeile lesbar und gut zu treffen (die Pfeile stehen dann übereinander), und lässt
  sich das Blatt bis zu „Übernehmen“ und „Löschen“ bedienen? (ab Paket 31)
- [ ] 86. „Als Text bearbeiten“: Stehen alle Zeilen im Textfeld, auch Überschriften? Etwas ändern und „Als Liste bearbeiten“:
  Ist nichts verloren? App schließen und den Editor neu öffnen: Kommt die zuletzt gewählte Ansicht?

**Paket 22, F35 vom 20.12.2026 (Nr. 232–234)**

- [ ] 87. Eine Einkaufsliste mit 10–15 Einträgen anlegen (gern aus zwei Rezepten und ein paar getippten). Stehen deutlich mehr
  Einträge auf dem Bildschirm als vorher? Sind Text, Menge rechts und das Kästchen gut zu lesen und zu treffen? Dasselbe mit der
  größten Systemschrift: Wird das Kästchen mit größer, bricht ein langer Name um statt abgeschnitten zu werden? (ab Paket 31)
- [x] 88. Gruppen-Überschriften: klein, grau, normale Schreibweise, mit Anzahl („Gemüse · 3“)? Stören sie beim Lesen der Liste?
- [x] 89. Schnell drei oder vier Einträge nacheinander abhaken: Erscheint der Haken sofort beim Tippen? Bleibt alles am Platz,
  solange du tippst, und rutschen die abgehakten etwa drei Sekunden nach dem letzten Tipp gemeinsam nach unten unter
  „Erledigt (n)“? Wirkt die Bewegung ruhig?
- [ ] 90. Hängt beim Abhaken etwas, oder wird ein Tipp verschluckt? Absichtlich etwas unsauber tippen (Finger leicht seitlich
  bewegen), auch direkt nach einem Wischen zum Löschen. Einen Doppeltipp versuchen: Bleibt der Eintrag abgehakt?
- [x] 91. Einen abgehakten, noch grauen Eintrag vor dem Rutschen noch einmal antippen: Ist der Haken weg, und bleibt er an seinem
  Platz? „Erledigt (n)“ aufklappen, einen Eintrag antippen: Steht er wieder in seiner Gruppe? App schließen und neu öffnen: Ist
  „Erledigt“ noch so auf- oder zugeklappt wie vorher?
- [ ] 92. Mit Sync auf beiden Handys: Auf einem Handy abhaken. Kommt der Haken auf dem anderen an, und steht der Eintrag dort gleich
  unter „Erledigt“? Steht „Das andere Handy …“ nur, solange etwas noch nicht übertragen ist, und das Wolken-Symbol klein rechts?
- [ ] 93. Himbeere dunkel und ein helles Schema: Sind Kästchen (offen und abgehakt), graue Mengen und Überschriften gut zu sehen?
  Wischen zum Löschen und „Rückgängig“ funktionieren wie bisher, die rote Fläche ist so hoch wie die Zeile.

**Paket 23, F36 vom 20.12.2026 (Nr. 235–236)**

- [x] 94. Auf dem Pixel 9 in der installierten App Himbeere und „Dunkel“ wählen, die App schließen und am nächsten Tag
  wieder öffnen (am besten war das Handy über Nacht im WLAN und am Ladekabel). Ist der Balken unten dunkel in der Farbe der App?
  Ist er es nicht: die graue Prüfzeile unter dem Hinweis zur Balkenfarbe ablesen (Punkt 120). – entfällt, Balken bleibt (Nr. 246)
- [x] 95. Danach ein helles Schema wählen (etwa Taube hell) und einen Tag später wieder prüfen: Ist der Balken jetzt hell
  in dieser Farbe? Sonst die Prüfzeile ablesen (Punkt 120). – entfällt, Balken bleibt (Nr. 246)
- [x] 96. Ist nach zwei Tagen keine Änderung zu sehen: App vom Startbildschirm entfernen und in Chrome neu hinzufügen. Hat
  der Balken dann die Farbe des gewählten Schemas? (Rezepte bleiben erhalten, wenn der Sync eingerichtet ist; sonst vorher
  unter Einstellungen eine Sicherung speichern.) Danach die Prüfzeile ablesen (Punkt 120). – entfällt, Balken bleibt (Nr. 246)
- [x] 97. Zeichnet die App bis unter die Leiste unten, also ist dort statt eines Balkens der Inhalt der App zu sehen? Wenn ja:
  Liegt die Menüleiste unten noch ganz über der Leiste des Handys, nichts verdeckt? (Nr. 236) Die Prüfzeile (Punkt 120) betrifft nur
  die Farbe, nicht diese Frage. – entfällt, Balken bleibt (Nr. 246)

**Paket 24, F37 vom 20.12.2026 (Nr. 237)**

- [ ] 98. Pixel 9 mit Sync: Schnell mehrere Einträge abhaken und neue hinzufügen. Rutscht die Liste dabei nach oben oder unten,
  auch wenn die Plakette zwischen „Synchronisiert“ und „… ausstehend“ wechselt? Sie soll stillstehen.
- [ ] 99. Flugmodus an („Offline · … Änderungen ausstehend“) und größte Systemschrift: Stehen Zähler und Plakette in einer
  Zeile? Ein langer Eintragsname: Bricht er gleich um, ob das Wolken-Symbol rechts da ist oder nicht? (ab Paket 31)

**Paket 25 vom 20.12.2026 (Nr. 238–240)**

- [ ] 100. Viele Fotos und Screenshots: dieselben Screenshots eines schon gespeicherten Rezepts noch einmal importieren. Steht
  der Auftrag als „Schon vorhanden“, und gibt es das Rezept nur einmal? (Nr. 239)

**Paket 26 vom 20.12.2026 (Nr. 241)**

- [ ] 101. Screenshot-Import beim ersten Mal (oder nach gelöschtem Browser-Cache): während „Texterkennung wird geladen …“ auf
  „Abbrechen“ tippen. Verschwindet die Anzeige sofort? (Nr. 241)

**Paket 27 vom 20.12.2026 (Nr. 242–243)**

- [ ] 102. Pixel 9 und iPhone, Einkaufsliste: einen Eintrag lange drücken. Öffnet sich „Eintrag bearbeiten“, auf dem iPhone ohne
  Text-Markierung und ohne Kontextmenü? Menge und Name ändern, „Übernehmen“: Steht die Zeile richtig da? Im Blatt „Löschen“,
  dann „Rückgängig“: Ist der Eintrag wieder da? Danach schnell mehrere Einträge abhaken: Zählt jeder Tipp? (Nr. 242)
- [ ] 103. Größte Systemschrift, Einkaufsliste mit Mengen und langen Namen: Steht die Menge vorn in derselben Zeile, und bricht
  der Text sauber um, ohne in das Wolken-Symbol zu laufen? (Nr. 243) (ab Paket 31)
- [x] 104. „4 große Kartoffeln“ eintippen. Steht die Zeile „4 große Kartoffeln“ in der Gruppe Gemüse? (Nr. 243)

**Paket 29 vom 20.12.2026 (Nr. 245)**

- [ ] 110. iPhone, in Safari und als installierte App: ein Foto in Apple Fotos kopieren, im Editor beim Rezeptfoto auf
  „Einfügen“ tippen. Kommt das Bild direkt ins Blatt zum Zuschneiden? Wenn nicht: Was steht unter der Meldung bei
  „Gefunden“ bzw. „Fehler“ (bitte abschreiben), und kommt das Bild an, wenn man lange in das Feld darunter drückt und
  „Einfügen“ wählt? (Nr. 245)
- [ ] 111. Dasselbe mit einem Foto, das in Google Fotos kopiert wurde. (Nr. 245)
- [ ] 112. Dasselbe im Screenshot-Import mit „Aus Zwischenablage einfügen“: Kommt das Bild direkt oder über das Feld in die
  Liste? Text, der in das Feld eingefügt wird, darf nirgends auftauchen. (Nr. 245)
- [ ] 113. Gegenprobe auf dem Pixel 9: Foto in Google Fotos kopieren, im Editor „Einfügen“ und im Screenshot-Import „Aus
  Zwischenablage einfügen“. Kommt das Bild weiter direkt an, ohne Feld? (Nr. 245)

**Paket 28 vom 20.12.2026 (Nr. 244)**

- [x] 114. Einkaufsliste, „+“ neben den Reitern: drei Läden anlegen (etwa zwei Supermärkte und eine Drogerie), einen
  umbenennen und mit den Pfeilen an eine andere Stelle schieben. Die Einkaufsliste verlassen und wieder öffnen: Steht „Alle“
  vorn, und stehen Läden mit gleich vielen Einträgen in dieser Reihenfolge? Zeigt jeder Reiter die Zahl offener
  Einträge? (Sortierung nach Anzahl: Punkt 179)
- [ ] 115. Die Reiter von links nach rechts durchtippen. In einem Laden-Reiter etwas eintippen: Steht es nur dort und
  unter „Alle“ (mit dem Ladennamen klein darunter)? Über die Liste wischen wechselt den Reiter nicht. App schließen und
  neu öffnen: Ist der zuletzt offene Reiter wieder da?
- [ ] 116. Zutaten aus einem Rezept auf die Liste schicken: Stehen sie unter „Ohne Laden“? Einen Eintrag lange drücken,
  im Blatt einen Laden wählen, „Übernehmen“: Steht er im richtigen Reiter? Dasselbe auf dem iPhone.
- [ ] 117. Mit Sync: Kommen Läden, Reihenfolge und die Zuordnung der Einträge nach dem Sync auf dem zweiten Handy (iPhone)
  an? Dort einen Eintrag in einen anderen Laden legen: Kommt das auf dem ersten Handy an?
- [ ] 118. Größte Systemschrift: Lässt sich die Reiterleiste waagerecht scrollen, ohne dass etwas überlappt oder
  abgeschnitten wird? Lässt sich das Blatt „Läden“ bis zum Knopf „Laden hinzufügen“ bedienen? (ab Paket 31)
- [ ] 119. Einen Laden mit Einträgen löschen: Nennt die Rückfrage die Zahl, und stehen die Einträge danach unter
  „Ohne Laden“? „Rückgängig“ steht unten im offenen Blatt und holt Laden und Einträge zurück (Nr. 278). In einem Laden-Reiter „Abgehakte entfernen“: Bleiben die
  abgehakten Einträge der anderen Läden stehen?

**Paket 30 vom 21.12.2026 (Nr. 246)**

- [x] 120. Pixel 9, installierte App, Kobalt dunkel: Einstellungen → Darstellung, die graue Prüfzeile unter dem Hinweis
  zur Balkenfarbe ablesen (Farbe, Datei, App-Stand) und zusammen mit einem Screenshot vom Balken unten an den
  Feedback-Chat geben. Steht dort „Update wartet“, das bitte mit angeben. – entfällt, Balken bleibt (Nr. 246)

**Paket 31 vom 22.12.2026 (Nr. 247)**

- [x] 121. Pixel 9, in der installierten App und im Chrome-Tab, Schriftgröße am Handy auf Standard: Sieht reciP aus wie
  vorher (Startseite, Rezept, Kochmodus, Editor, Einkaufsliste, Mehr, Import), mit gleicher Schriftgröße, gleichen
  Abständen und gleichen Zeilenumbrüchen? (Nr. 247)
- [ ] 122. Danach am Handy die größte Schriftgröße einstellen, reciP ganz schließen (aus der Liste der offenen Apps
  wischen) und neu öffnen, in der installierten App und im Chrome-Tab: Ist die Schrift in reciP größer? Läuft auf den
  Seiten aus Punkt 121, im Kochmodus mit Foto und zwei Timern, im Blatt „Läden“ und beim Link-Import etwas über den Rand
  oder wird etwas verdeckt? Wird die Schrift nur im Chrome-Tab größer und in der installierten App nicht, das bitte mit
  angeben. (Nr. 247)
- [ ] 123. iPhone, in Safari und in der installierten App: Sieht reciP aus wie vorher? reciP folgt der Schriftgröße
  des iPhones weiterhin nicht. (Nr. 247)

**Paket 32 vom 22.12.2026 (Nr. 248)**

- [ ] 124. Denselben Instagram-Screenshot wie bei Punkt 11 (Rezept in der Beschreibung, Kommentare darunter) noch einmal
  importieren. Unter „Zeilen zuordnen“: Stehen Kontozeile, Einleitungstext, Hashtags, Datum, „Für dich“, Namenszeilen und
  Kommentare auf „Ignorieren“? Sind die Zutaten in zwei Gruppen (die zweite unter „Für die … Sauce“) und gibt es fünf
  Schritte? Bleibt der Titel leer? Zeilen, die falsch stehen, bitte mit ihrem Text notieren. (Nr. 248)
- [ ] 125. Einen KptnCook-Screenshot und einen Screenshot einer anderen Rezept-App importieren: Sind Titel, Zutaten und
  Schritte so zugeordnet wie vorher, und fehlt keine Zeile? (Nr. 248)

**Paket 34 vom 22.12.2026 (Nr. 250–252)**

- [ ] 131. Kochmodus: Steht Salz unter den Nüssen, obwohl es in der Zutatenliste fehlt?
  1. Das KptnCook-Rezept öffnen, dessen Schritt „Nüsse und Salz dazugeben“ sagt (sinngemäß).
  2. „Jetzt kochen“ tippen und mit „Weiter“ bis zu diesem Schritt gehen.
  3. Unter „Dafür brauchst du“ nachsehen.
  4. Danach drei, vier andere Rezepte im Kochmodus durchgehen.

  Passt, wenn: Unter den Nüssen steht „Salz“ ohne Menge, und in den anderen Rezepten taucht Salz, Pfeffer, Öl oder Wasser
  nirgends auf, wo es nicht hingehört (etwa bei „im Wasserbad“, „Pfefferminze“ oder „unter fließendem Wasser waschen“).
  (Nr. 250)
- [ ] 132. KI-Chat-Import: Kommen Arbeitszeit und Gesamtzeit mit, auch wenn im Chat keine Zeiten standen?
  1. In ChatGPT ein Rezept besprechen, ohne Zeiten zu nennen.
  2. In reciP „Rezept importieren“ → „Aus KI-Chat einfügen“ → „Prompt kopieren“ (den Prompt neu kopieren, der alte
     verlangt keine Zeiten).
  3. Den Prompt im Chat senden, den Codeblock der Antwort kopieren, in reciP „Aus Zwischenablage einfügen“ und
     „Importieren“ tippen.
  4. Im Editor „Arbeitszeit“ und „Gesamtzeit“ ansehen.
  5. Gegenprobe: dasselbe mit einem Rezept, bei dem im Chat Zeiten genannt wurden.

  Passt, wenn: Beide Felder sind gefüllt und die Zeiten sind realistisch; bei der Gegenprobe stehen genau die Zeiten aus
  dem Chat. (Nr. 251)
- [x] 133. Startseite: Filter „Gerichtart“. – entfällt, dort sind es jetzt Reiter, siehe Punkt 153 (Nr. 261)

**Paket 33, 38 und 39 vom 22.12.2026 (Nr. 249, 254, 255)**

- [ ] 126. Pixel 9, Import: Kommt „Import verwerfen?“, während die Bilder noch zu sehen sind?
  1. In reciP „Rezept importieren“ → „Per Link“ tippen, einen Link einfügen, „Screenshots hinzufügen“ und zwei
     Screenshots wählen.
  2. Die Zurück-Geste vom Rand machen (oder die Zurück-Taste).
  3. Im Blatt „Behalten“ tippen.
  4. Wieder „Per Link“ tippen, die Zurück-Geste machen und das Blatt durch Tippen auf die graue Fläche darüber schließen.
  5. Noch einmal die Zurück-Geste machen und „Verwerfen“ tippen.
  6. Dasselbe mit „Fotos und Screenshots“ auf der Import-Übersicht.

  Passt, wenn: Die Frage erscheint über der Import-Seite mit den Bildern, die Import-Übersicht ist bei der Geste nicht zu
  sehen und der Bildschirm macht keine Wischbewegung zur vorigen Seite. Nach „Behalten“ bzw. „Verwerfen“ ist man mit dieser
  einen Geste auf der Import-Übersicht, nach „Behalten“ sind die Bilder beim nächsten Öffnen noch da. Nach dem Schließen
  bleibt die Seite, und die nächste Geste fragt wieder. Bitte angeben, falls die Wischbewegung noch da ist. (Nr. 249)
- [ ] 127. Pixel 9, Editor: Kommt „Änderungen verwerfen?“ ohne Wischbewegung?
  1. Ein Rezept öffnen, „Bearbeiten“ tippen und den Titel ändern.
  2. Die Zurück-Geste machen.
  3. „Weiter bearbeiten“ tippen, dann noch einmal die Zurück-Geste machen und „Verwerfen“ tippen.
  4. Wieder „Bearbeiten“, eine Zutat antippen, sodass das Blatt „Zutat bearbeiten“ offen ist, Titel nicht ändern, die
     Zurück-Geste machen.
  5. Einmal „Bearbeiten“ öffnen, nichts ändern, die Zurück-Geste machen.

  Passt, wenn: Bei Schritt 2 bleibt der Editor stehen und die Frage erscheint; nach „Verwerfen“ ist man mit dieser einen
  Geste auf der Rezeptseite mit dem alten Titel. Bei Schritt 4 schließt nur das Blatt. Bei Schritt 5 geht es ohne Frage
  zur Rezeptseite. (Nr. 249)
- [ ] 128. iPhone, Import und Editor: Fragt die erste Wischgeste vom linken Rand auf der Seite selbst?
  1. Wie Punkt 126 Schritte 1–5 (Link-Import mit Screenshots), mit der Wischgeste vom linken Rand.
  2. Wie Punkt 127 Schritte 1–3 und 5.
  3. Nach Schritt 1 einen Screenshot-Import bis „Rezept anlegen“ durchgehen und im Editor zurückwischen.

  Passt, wenn: Die erste Wischgeste bleibt auf der Seite (Bilder bzw. geänderter Titel zu sehen) und öffnet die Frage;
  „Behalten“ bzw. „Verwerfen“ führen mit einem Tipp zurück. Nach „Rezept anlegen“ führt das Zurückwischen zur
  Import-Übersicht, nicht auf eine leere Import-Seite. Ohne Änderung reicht eine Geste. (Nr. 249)
- [ ] 129. Einstellungen: Steht der App-Stand unten, und ist die Prüfzeile weg?
  1. Pixel 9, installierte App: „Mehr“ → „Einstellungen“ öffnen und ganz nach unten scrollen.
  2. „Darstellung“ öffnen und unter dem Farbschema nachsehen.
  3. Dasselbe auf dem iPhone, in Safari und in der installierten App.

  Passt, wenn: Ganz unten auf „Einstellungen“ steht klein und grau „App-Stand“ mit Datum und Uhrzeit (bei einem
  wartenden Update dahinter „· Update wartet“), auf „Mehr“ steht er nicht. Unter „Darstellung“ steht auf dem Pixel nur
  noch der Satz zur Leiste unten, keine Zeile „Gemeldete Balkenfarbe“. (Nr. 254)
- [ ] 130. Rezeptseite: Sind Uhr, Blatt und Stern in den drei Kacheln gleich groß und ganz zu sehen?
  1. iPhone, ein Rezept mit Gesamtzeit über einer Stunde öffnen, am besten eins mit „Pescetarisch“ (z. B. mit Lachs).
  2. Die Kacheln „Zeit“, „Ernährung“ und „Bewertung“ unter „Bearbeiten“ ansehen.
  3. Auf dem Pixel 9 dasselbe Rezept öffnen.

  Passt, wenn: Auf dem iPhone sind die drei Symbole gleich groß und vollständig, die drei Kacheln stehen in einer Reihe
  und kein Wort ragt aus seiner Kachel. Auf dem Pixel 9 sieht die Reihe aus wie vorher. (Nr. 255)

**Paket 37 vom 22.12.2026 (Nr. 253)**

- [ ] 137. Einkaufsliste: Werden Zitronensaft und -schale aus zwei Rezepten zu einer Bio-Zitrone?
  1. Ein Rezept mit „2 EL Zitronensaft“ und ein zweites mit „1 TL Zitronenschale“ anlegen (oder vorhandene nehmen).
  2. In beiden „Einkaufsliste“ und im Blatt „… Zutaten hinzufügen“ tippen.
  3. „Einkauf“ öffnen und die Zeile unter „Obst“ ansehen.
  4. Die Zeile antippen (abhaken), dann unter „Erledigt“ noch einmal antippen.

  Passt, wenn: Es gibt eine Zeile „1 Bio-Zitrone“, darunter klein „für Schale, 2 EL Saft“ und „Aus: …“ mit beiden
  Rezepten; nach dem Zurückholen steht sie wieder so unter „Obst“. (Nr. 253)
- [ ] 138. Einkaufsliste: Bleibt „2 Zitronen“ stehen, wenn man „1 Bio-Zitrone“ abhakt oder in einen anderen Laden legt?
  1. Ein Rezept mit „9 EL Zitronensaft“ und „1 TL Zitronenschale“ auf die Liste setzen.
  2. Prüfen, dass „1 Bio-Zitrone“ direkt über „2 Zitronen“ steht.
  3. „1 Bio-Zitrone“ abhaken, Anzahl der anderen Zeile ansehen, zurückholen.
  4. „1 Bio-Zitrone“ lange drücken, einen Laden wählen, „Übernehmen“; in „Alle“ und im Laden-Reiter nachsehen.
  5. Im Blatt wieder „Ohne Laden“ wählen. Dann „2 Zitronen“ abhaken und zurückholen.
  6. „1 Bio-Zitrone“ nach links wischen und löschen.

  Passt, wenn: „2 Zitronen“ bleibt bei Schritt 3 bis 5 immer bei 2; stehen beide im selben Laden und sind beide offen,
  stehen sie direkt untereinander, Bio zuerst; nach dem Löschen steht „3 Zitronen“ da. (Nr. 253)
- [x] 139. Einkaufsliste: Werden Eigelb und Eier zusammengezählt?
  1. Ein Rezept mit „3 Eier“ und ein zweites mit „2 Eigelb“ auf die Liste setzen.
  2. Unter „Milchprodukte & Eier“ nachsehen.

  Passt, wenn: Es steht „5 Eier“ da, klein „für 3 ganze, 2 Eigelb“. (Nr. 253)
- [x] 140. Einkaufsliste: Wird ein selbst eingetippter Zitronensaft umgerechnet?
  1. Im Eingabefeld „4 EL Zitronensaft“ eintippen und hinzufügen.
  2. Die Zeile lange drücken und das Blatt ansehen, dann die Anzahl auf 3 ändern und „Übernehmen“.

  Passt, wenn: Es steht „2 Zitronen“ da, klein „für 4 EL Saft“; im Blatt stehen „Zitronen“ und 2; danach steht
  „3 Zitronen“ ohne kleine Zeile da. (Nr. 253)
- [ ] 141. Zutatenkatalog: Gilt „Wie im Rezept“ auch auf dem anderen Handy?
  1. Mehr → Einstellungen → „Zutatenkatalog verwalten“, „Zitronensaft“ suchen und antippen.
  2. Unter „Einkaufen als“ „Wie im Rezept“ wählen und „Speichern“.
  3. Auf der Einkaufsliste nachsehen (es sollte noch Zitronensaft darauf stehen, sonst einen eintippen).
  4. Auf dem zweiten Handy synchronisieren und dort die Einkaufsliste und den Zitronensaft im Katalog ansehen.
  5. Zum Schluss im Katalog wieder „Zitrone“ als „Einkaufen als“ wählen, „Ein Stück ergibt“ 45 ml, „Speichern“.

  Passt, wenn: Nach Schritt 2 steht der Zitronensaft auf beiden Handys wieder als „… EL Zitronensaft“ auf der Liste, und
  im Katalog des zweiten Handys ist „Wie im Rezept“ gewählt; nach Schritt 5 wieder als Zitrone. (Nr. 253)

**Paket 40 vom 22.12.2026 (Nr. 256–257)**

- [x] 143. Einkaufsliste: Bleibt ein abgehakter Eintrag oben in seiner Gruppe, bis alle zusammen nach „Erledigt“ gehen?
  1. Unter „Einkauf“ vier Gemüse eintippen, jeweils mit „Hinzufügen“: „2 Zwiebeln“, „3 Karotten“, „1 Lauch“, „2 Zucchini“.
  2. Prüfen, dass alle vier unter einer Überschrift „Gemüse“ stehen.
  3. Den obersten Eintrag antippen (abhaken), kurz danach den dritten.
  4. Zwei Sekunden auf die Liste schauen, ohne etwas anzutippen.
  5. Warten, bis „Erledigt (2)“ erscheint, „Erledigt (2)“ antippen und den ersten Eintrag dort wieder antippen.

  Passt, wenn: Nach Schritt 3 und 4 stehen alle vier Einträge unverändert an ihrem Platz, die abgehakten grau und
  durchgestrichen; erst nach etwa drei Sekunden gehen beide zusammen unter „Erledigt (2)“; nach Schritt 5 steht der
  zurückgeholte Eintrag wieder ganz oben unter „Gemüse“. (Nr. 256)
- [ ] 144. Einkaufsliste: Führt „Eintrag bearbeiten“ bei einem Eintrag aus zwei Rezepten zu beiden Rezepten? (Pixel und iPhone)
  1. Zwei Rezepte nehmen, die beide Zwiebeln enthalten. In beiden „Einkaufsliste“ und im Blatt „… Zutaten hinzufügen“ tippen.
  2. „Einkauf“ öffnen und den Eintrag „… Zwiebeln“ lange drücken.
  3. Unter „Aus den Rezepten“ das erste Rezept antippen, dann oben „Zurück“ (oder die Zurück-Geste).
  4. Den Eintrag wieder lange drücken und das zweite Rezept antippen, dann zurück.
  5. Einen selbst eingetippten Eintrag (etwa „Spülmittel“) lange drücken.

  Passt, wenn: Im Blatt stehen beide Rezepte untereinander, lange Titel brechen um; jeder Tipp öffnet das richtige
  Rezept; Zurück führt auf die Einkaufsliste im selben Reiter und an dieselbe Stelle, das Blatt ist zu; bei „Spülmittel“
  gibt es keinen Bereich „Aus dem Rezept“. (Nr. 257)
- [ ] 145. Einkaufsliste: Steht ein neuer Eintrag oben in seiner Gruppe, und kommen Rezept-Zutaten in Rezeptreihenfolge?
  1. Unter „Einkauf“ nacheinander „2 Zwiebeln“, „1 Lauch“ und „2 Zucchini“ eintippen, jeweils mit „Hinzufügen“.
  2. Ein Rezept mit mindestens drei Gemüsen öffnen (nicht Zwiebeln, Lauch oder Zucchini), „Einkaufsliste“ und
     im Blatt „… Zutaten hinzufügen“ tippen.
  3. „Einkauf“ öffnen und die Gruppe „Gemüse“ ansehen.
  4. Ein weiteres Rezept mit Zwiebeln auf die Liste setzen und wieder unter „Gemüse“ nachsehen.

  Passt, wenn: Nach Schritt 1 steht „2 Zucchini“ oben, darunter „1 Lauch“, dann „2 Zwiebeln“; nach Schritt 3 stehen die
  Gemüse des Rezepts darüber, in derselben Reihenfolge wie im Rezept; nach Schritt 4 sind die Zwiebeln zu einer Zeile
  zusammengezählt und stehen weiter ganz unten. (Nr. 256)

**Paket 41 vom 22.12.2026 (Nr. 258)**

- [ ] 147. Mehr: Passen alle Karten ohne Scrollen auf den Bildschirm?
  1. Pixel 9, installierte App: unten „Mehr“ tippen.
  2. Nachsehen, ob „Zuletzt gesichert …“ bzw. der Hinweis zur Sicherung über der Leiste unten zu sehen ist, ohne zu scrollen.
  3. Dasselbe auf dem iPhone, in der installierten App und in Safari.

  Passt, wenn: Auf dem Pixel und in der installierten App auf dem iPhone stehen die drei Zahlen, die Karten Sammlungen,
  Rezept importieren, Neu importiert, Angaben ergänzen und Zuletzt gelöscht, Einstellungen und Hilfe und die Zeile zur
  Sicherung ohne Scrollen über der Leiste; „Angaben ergänzen“ hat eine Zahl, wenn bei einem Rezept etwas fehlt. In Safari
  mit Adressleiste darf man scrollen müssen (das war vorher auch so). (Nr. 258)
- [ ] 148. Angaben ergänzen: Lassen sich fünf Rezepte abarbeiten?
  1. „Mehr“ → „Angaben ergänzen“ öffnen und die Zahl auf der Karte merken.
  2. Oben „Landesküche“ tippen, bei einem Rezept „Küche fehlt“ tippen und eine Küche wählen.
  3. Unten „Rückgängig“ tippen, dann die Küche noch einmal wählen.
  4. „Alle“ tippen, bei einem Rezept „Ernährung prüfen“ tippen, die genannten Zutaten lesen und eine Ernährung wählen.
  5. Bei einem Rezept „Gerichtart fehlt“ tippen, zwei Arten wählen und „Fertig“.
  6. Bei einem Rezept „Foto fehlt“ tippen, „Im Editor öffnen“, ein Foto hinzufügen und „Speichern“.
  7. Bei einem fünften Rezept eine Angabe mit „Fehlt nichts“ abhaken.
  8. Zurück zu „Mehr“ und die Zahl ansehen.

  Passt, wenn: Jede Wahl schließt das Blatt und der Hinweis verschwindet aus der Zeile, ohne dass die Liste springt; eine
  Zeile ohne offene Angabe klappt kurz danach zu. Nach „Rückgängig“ steht „Küche fehlt“ wieder da. Nach „Speichern“ ist man
  wieder in der Liste an derselben Stelle. Die Zahl auf „Mehr“ ist um die fertigen Rezepte kleiner, auf der Startseite
  bleibt die Reihenfolge unter „Zuletzt hinzugefügt“ gleich. (Nr. 258)
- [ ] 149. Angaben ergänzen: Zeigt das zweite Handy nach dem Sync dieselbe Liste?
  1. Nach Punkt 148 auf dem ersten Handy warten, bis oben rechts auf „Mehr“ der Sync durch ist.
  2. Auf dem zweiten Handy reciP öffnen (oder in den Vordergrund holen) und „Mehr“ → „Angaben ergänzen“ öffnen.
  3. Das Rezept aus Schritt 7 suchen.

  Passt, wenn: Die Zahl auf „Mehr“ und die Liste sind auf beiden Handys gleich, und die mit „Fehlt nichts“ abgehakte Angabe
  steht auch auf dem zweiten Handy nicht mehr. Hat das zweite Handy noch die alte App, fehlt dort die Karte; das Abhaken geht
  beim Bearbeiten dort nicht verloren. (Nr. 258)

**Paket 42 vom 22.12.2026 (Nr. 259)**

- [ ] 151. Kochmodus: Zeigt „Für Variante 1 Kakaopulver …“ die 25 g aus der Liste statt „1“?
  1. Das Rezept öffnen, dessen Schritte „Für Variante 1 Kakaopulver …“ und „Für Variante 2 Cranberrys …“ sagen.
  2. „Jetzt kochen“ tippen und mit „Weiter“ bis zu diesen Schritten gehen; unter „Dafür brauchst du“ nachsehen.
  3. Den Kochmodus schließen, auf der Rezeptseite die Portionen verdoppeln.
  4. Wieder „Jetzt kochen“ tippen und dieselben Schritte ansehen.

  Passt, wenn: Bei Schritt 2 steht „Kakaopulver 25 g“ und „Cranberrys 30 g“, ohne „von …“; nach dem Verdoppeln 50 g
  und 60 g, und im Schritt-Text stehen weiter „Variante 1“ und „Variante 2“. (Nr. 259)

**Paket 43 vom 22.12.2026 (Nr. 260–263)**

- [ ] 152. Startseite: Öffnet das Suchsymbol das Feld samt Tastatur?
  1. Startseite öffnen, oben rechts die Lupe antippen und ein Rezept suchen.
  2. Ein Rezept öffnen und zurückgehen.
  3. Das X oben rechts antippen.

  Passt, wenn: Die Tastatur geht beim Antippen der Lupe von selbst auf (auch auf dem iPhone); nach dem Zurückgehen
  steht die Suche noch da; nach dem X ist das Feld weg und die ganze Liste zu sehen. (Nr. 260)
- [ ] 153. Startseite: Wechseln die Reiter die Gerichtart?
  1. Nacheinander „Frühstück“, „Hauptgericht“ und „Ohne Angabe“ antippen, die Reihe dazu seitlich schieben.
  2. „Dessert“ antippen, dann unten „Zufall“.
  3. Zurück auf der Startseite „Alle“ antippen.

  Passt, wenn: Die Liste zeigt jeweils nur diese Gerichtart, die Zahl am Reiter stimmt mit der Liste überein, und
  „Zufall“ zeigt oben „Dessert“ als Filter. (Nr. 261)
- [x] 154. Einkaufsliste: Werden Eier aus zwei Rezepten zusammengezählt?
  1. „3 Stück Eier“ eintippen, danach „1 Ei“.

  Passt, wenn: Eine Zeile „4 Eier“ dasteht. (Nr. 262)

**Paket 45 vom 22.12.2026 (feedback.md Nr. 9, Nr. 264–267)**

- [ ] 155. Leiste unten: Passen sechs Einträge mit Wörtern?
  1. Startseite öffnen und die Leiste unten ansehen.
  2. In den Einstellungen des Handys die größte Schrift einstellen und reciP wieder öffnen.

  Passt, wenn: Rezepte, Plan, Zufall, Reste, Einkauf und Mehr stehen in beiden Schriftgrößen ganz da, ohne „…“, und jeder
  Eintrag lässt sich sicher treffen. (Nr. 267) (ab Paket 31)
- [ ] 156. Plan: Lassen sich Rezepte und ein Text eintragen?
  1. Unten „Plan“ tippen. Beim heutigen Tag neben „Mittagessen“ das Plus tippen, ein Rezept suchen und antippen.
  2. Neben „Abendessen“ das Plus tippen, „Reste“ eintippen und „„Reste“ ohne Rezept eintragen“ tippen.
  3. Ein anderes Rezept öffnen, oben „Weitere Aktionen“ (drei Punkte) und „In den Wochenplan“ tippen, morgen und
     „Abendessen“ wählen, „Eintragen“.
  4. Im Hinweis unten „Plan öffnen“ tippen.

  Passt, wenn: Heute stehen das erste Rezept unter Mittagessen und „Reste“ unter Abendessen, morgen das zweite Rezept unter
  Abendessen, und heute ist umrandet. (Nr. 265)
- [ ] 157. Plan: Gehen Verschieben und Löschen, auch auf dem anderen Handy?
  1. Einen Eintrag antippen, „Verschieben“, einen anderen Tag und eine Mahlzeit wählen, unten „Verschieben“.
  2. Einen anderen Eintrag antippen, „Löschen“, dann im Hinweis „Rückgängig“.
  3. Etwa eine Minute warten und auf dem anderen Handy unten „Plan“ öffnen.

  Passt, wenn: Der verschobene Eintrag steht am neuen Platz, der gelöschte ist wieder da, und das andere Handy zeigt
  denselben Plan. Hat das andere Handy noch die alte App, fehlt dort „Plan“; nach dem Update ist der Plan da. (Nr. 264)
- [ ] 158. Plan: Kommt die Woche richtig auf die Einkaufsliste?
  1. Ein eingetragenes Rezept antippen, die Portionen verdoppeln, das Blatt schließen.
  2. „Woche auf die Einkaufsliste“ tippen, die Häkchen ansehen, unten „… auf die Einkaufsliste“ tippen.
  3. Im Hinweis „Liste öffnen“ tippen.
  4. Zurück zum Plan und wieder „Woche auf die Einkaufsliste“ tippen.

  Passt, wenn: Bei Schritt 3 stehen die Zutaten in doppelter Menge mit „Aus: …“, ohne Salz und Öl; bei Schritt 4 steht unter
  dem Rezept „Schon auf der Einkaufsliste“, und es ist nicht angehakt. (Nr. 266)

**Paket 46 vom 22.12.2026 (Nr. 268)**

- [ ] 163. Startseite: Erscheint „Neu in reciP“ nach dem nächsten Update einmal und dann nicht wieder?
  1. Warten, bis ein Paket nach Paket 46 live ist (beim Update auf Paket 46 selbst erscheint noch nichts).
  2. reciP öffnen, bei „Neue Version verfügbar“ auf „Neu laden“ tippen, auf der Startseite bleiben.
  3. Im Blatt „Neu in reciP“ auf „Schließen“ tippen.
  4. reciP ganz schließen und wieder öffnen.

  Passt, wenn: Das Blatt nach dem Neuladen auf der Startseite erscheint, mit dem neuen Eintrag oben, und nach dem
  erneuten Öffnen nicht wieder kommt. Auf beiden Handys. (Nr. 268)
- [ ] 164. Einstellungen: Öffnet der App-Stand die Liste aller Änderungen?
  1. Mehr → Einstellungen öffnen und ganz nach unten scrollen.
  2. Auf „App-Stand …“ tippen.
  3. Oben auf den Pfeil „Zurück“ tippen.

  Passt, wenn: Die Seite „Neu in reciP“ mit allen Änderungen erscheint, das Neueste oben, und „Zurück“ wieder auf
  „Einstellungen“ führt. Die Zeile „App-Stand …“ sieht aus wie vorher. Auf beiden Handys. (Nr. 268)

**Paket 47 vom 22.12.2026 (Nr. 269–270)**

- [ ] 166. Einstellungen → Darstellung: Sehen die vier neuen Farbschemata auf dem Handy gut aus?
  1. Mehr → Einstellungen → Darstellung öffnen, „Fjord“ antippen.
  2. Startseite, ein Rezept mit Foto, Einkaufsliste und „Mehr“ ansehen.
  3. Unter „Darstellung“ auf „Dunkel“ stellen und dieselben Seiten ansehen.
  4. Dasselbe mit „Leinen“, „Veilchen“ und „Mandarine“.

  Passt, wenn: Alle Texte, Symbole und Knöpfe gut zu lesen sind, hell und dunkel, und reciP nach dem Schließen und Öffnen
  in den gewählten Farben startet, ohne kurz andere zu zeigen. (Nr. 269)
- [ ] 167. Einstellungen → Darstellung: Passen die Farbkarten bei großer Schrift?
  1. In den Handy-Einstellungen die Schrift auf die größte Stufe stellen.
  2. reciP öffnen, Mehr → Einstellungen → Darstellung.
  3. „Mandarine“ antippen, danach die Schrift zurückstellen.

  Passt, wenn: Jeder Name ganz in seiner Karte steht, die Seite sich nicht seitlich schieben lässt und bei normaler
  Schrift wieder drei Karten nebeneinander stehen. (Nr. 270, 277)

**Paket 48 vom 22.12.2026 (F60, Nr. 271–274)**

- [ ] 168. Einstellungen → Darstellung: Lässt sich eine eigene Palette anlegen?
  1. Mehr → Einstellungen → Darstellung, unter „Eigene“ auf „Palette anlegen“ tippen.
  2. Hauptfarbe wählen, die Regler bewegen, danach „Zweite Farbe“ ändern.
  3. Einen Namen eingeben und „Speichern“ tippen.
  4. Startseite, ein Rezept, Einkaufsliste und „Mehr“ ansehen, hell und dunkel.

  Passt, wenn: Die Vorschau sofort folgt, die Palette nach dem Speichern gewählt ist und alles gut lesbar ist. (Nr. 271, 274)
- [ ] 169. Palette anlegen: Bleibt bei Gelb alles lesbar?
  1. „Palette anlegen“, bei der Hauptfarbe den Farbcode FFE500 eingeben.
  2. Den Hinweis lesen und beide Möglichkeiten antippen.
  3. Mit „Dunkle Knöpfe, Farbe als Fläche“ speichern, hell und dunkel ansehen.

  Passt, wenn: Der Hinweis verständlich ist, die Vorschau sich mit der Wahl ändert und kein Text und kein Symbol schlecht
  zu sehen ist. (Nr. 272)
- [ ] 170. Start: Erscheint die eigene Palette sofort?
  1. Eine eigene Palette und „Dunkel“ wählen, reciP ganz schließen.
  2. Flugmodus einschalten, reciP öffnen.

  Passt, wenn: Gleich die eigenen Farben erscheinen und nicht kurz andere. Auf beiden Handys. (Nr. 273)
- [ ] 171. Zwei Handys: Kommt die Palette auf dem anderen Handy an?
  1. Auf Handy A eine Palette anlegen, auf Handy B reciP öffnen und den Sync abwarten.
  2. Auf B unter „Darstellung“ die Palette wählen.
  3. Auf A die Hauptfarbe ändern und speichern, auf B den Sync abwarten.

  Passt, wenn: Die Palette auf B erst nach dem Antippen benutzt wird und die Änderung danach auch dort erscheint. (Nr. 273)
- [ ] 172. Zwei Handys: Was passiert beim Löschen?
  1. Auf B die Palette benutzen, auf A über den Stift löschen.
  2. Auf B den Sync abwarten, „Darstellung“ öffnen.
  3. Auf A „Rückgängig“ mit einer zweiten Palette ausprobieren.

  Passt, wenn: B die Farben behält, die Karte dort „Gelöscht“ zeigt und nach der Wahl eines anderen Schemas verschwindet,
  und „Rückgängig“ die Palette zurückbringt. (Nr. 274)
- [ ] 173. Palette anlegen: Passt die Seite bei großer Schrift?
  1. In den Handy-Einstellungen die größte Schrift wählen, „Palette anlegen“ öffnen.
  2. Alle vier Farben aufklappen, die Regler benutzen, danach die Schrift zurückstellen.

  Passt, wenn: Nichts abgeschnitten ist, sich nichts seitlich schieben lässt und „Speichern“ erreichbar ist. (Nr. 271)
- [ ] 178. Einstellungen → Darstellung: Sind die Farbkarten zu dritt gut lesbar und zu treffen?
  1. Mehr → Einstellungen → Darstellung öffnen.
  2. Nacheinander „Fjord“, „Veilchen“ und „Mandarine“ antippen.
  3. Bei einer eigenen Palette auf den Stift unter der Karte tippen.

  Passt, wenn: Drei Karten nebeneinander stehen, jeder Name ganz zu lesen ist, die gewählte Karte Rahmen und Häkchen hat und
  der Stift die richtige Palette öffnet. (Nr. 277)

**Paket 49 vom 22.12.2026 (Nr. 275)**

- [ ] 176. Rezept, Kochmodus, Editor und Liste: Bleiben lange Wörter mit der größten Schrift im Bildschirm?
  1. Am Handy die größte Schriftgröße einstellen, reciP ganz schließen und neu öffnen.
  2. Ein Rezept mit langen Zutatennamen öffnen (etwa „Süßkartoffeln“ oder „Paprikapulver edelsüß“) und bis zu „Notizen“
     scrollen. In das Feld tippen und etwas schreiben.
  3. Auf „Jetzt kochen“ tippen, zwei Timer starten und mit „Weiter“ durch alle Schritte gehen. Dabei auch versuchen, den
     Text seitlich zu schieben.
  4. Zurück auf der Rezeptseite auf „Bearbeiten“ tippen, bei den Zutaten auf „Als Text bearbeiten“ und die „Vorschau“
     darunter ansehen.
  5. Auf der Startseite in der Ansicht „Liste“ ein Rezept mit langem Titel ansehen.
  6. Am Handy wieder die Standard-Schriftgröße einstellen und dieselben Seiten noch einmal ansehen.

  Passt, wenn: Mit der größten Schrift kein Wort und keine Menge über den Rand läuft, sich nichts seitlich schieben lässt
  und das Feld für Notizen breit genug zum Schreiben ist. In der Liste hat ein langer Titel bis zu drei Zeilen, und lange
  Wörter sind mit Trennstrich getrennt. Mit der Standard-Schriftgröße sieht alles aus wie vorher.
  (Nr. 275)

**Paket 50 vom 22.12.2026 (Nr. 276)**

- [x] 177. Schrittfotos im Editor, danach große Schrift: Ist der Text lesbar und bleibt alles im Bildschirm?
  1. Mit der Standard-Schriftgröße ein Rezept mit mindestens zwei Schrittfotos öffnen, auf „Bearbeiten“ tippen und zu
     „Fotos zu den Schritten“ scrollen.
  2. Bei einem der Fotos nacheinander auf Zuschneiden und Tauschen tippen und jeweils abbrechen. Danach das Foto löschen
     und den Editor mit „Abbrechen“ verlassen.
  3. Am Handy die größte Schriftgröße einstellen, reciP ganz schließen und neu öffnen.
  4. Auf der Startseite in der Ansicht „Liste“ auf „Auswählen“ tippen und ein Rezept mit dem Schild „Pescetarisch“ ansehen.
  5. Ein Rezept mit einem langen Wort im Titel öffnen, Titel und die Zeile „Zutaten“ mit den Portionen ansehen.
  6. Auf „Jetzt kochen“ tippen und bis zur letzten Seite „Fertig – als gekocht markieren?“ gehen.
  7. Am Handy wieder die Standard-Schriftgröße einstellen.

  Passt, wenn: Im Editor neben dem Foto zwei Zeilen Text stehen, die drei Knöpfe rechts darunter liegen und jeder das
  richtige Foto trifft. Mit der größten Schrift ragt nichts über den Rand, nichts lässt sich seitlich schieben, lange
  Wörter im Titel haben einen Trennstrich, und das Fragezeichen steht nicht allein in einer Zeile. (Nr. 276)

**Paket 51 vom 22.12.2026 (Nr. 278)**

- [ ] 179. Einkaufsliste: Stehen die Läden mit den meisten offenen Einträgen vorn?
  1. „Einkauf“ öffnen. Mindestens drei Läden sollten angelegt sein, einer davon ohne Einträge.
  2. In einen Laden, der weiter hinten steht, mehrere Artikel eintippen.
  3. Unten auf „Plan“ und dann wieder auf „Einkauf“ tippen.
  4. In dem Laden, der jetzt vorn steht, alle Einträge abhaken und warten, bis sie unter „Erledigt“ stehen.
  5. Noch einmal auf „Plan“ und wieder auf „Einkauf“ tippen.

  Passt, wenn: Nach Schritt 3 der Laden mit den meisten offenen Einträgen direkt hinter „Alle“ steht und Läden mit 0 hinten.
  In Schritt 4 bleiben die Reiter an ihrem Platz, erst nach Schritt 5 steht der leere Laden weiter hinten. Der Reiter, der
  zuletzt offen war, ist danach noch gewählt und zu sehen. (Nr. 278)

**Paket 52 vom 22.12.2026 (Nr. 279–281)**

- [ ] 180. Kochmodus: Stehen unter „Dafür brauchst du“ die richtigen Zutaten?
  1. Ein Rezept öffnen, dessen Zutaten in Abschnitten stehen („Für den Teig“, „Für den Guss“) und in dem eine Zutat
     in zwei Abschnitten vorkommt, zum Beispiel Öl, Zucker oder Salz.
  2. Die Portionen erhöhen und „Jetzt kochen“ tippen.
  3. Alle Schritte durchgehen und jeweils Text und „Dafür brauchst du“ vergleichen.

  Passt, wenn: Bei jedem Schritt die Zutat aus dem Abschnitt steht, um den es geht. Ist unklar,
  welcher gemeint ist, stehen beide mit ihrem Abschnitt da, oder einmal die Menge aus dem Text. Mengen im Text und darunter passen zusammen. Was nur nebenher backt oder kocht
  („Während die Kartoffeln backen, …“), fehlt, und bei „etwas Öl“ steht nur der Name. Bitte den Satz angeben, wenn eine
  Zutat fehlt oder falsch ist. (Nr. 279, 280)
- [ ] 181. Editor: Werden Größenangaben richtig gelesen?
  1. Ein Rezept mit einer Zeile wie „4 mittelgroße bis große Kartoffeln“ öffnen, „Bearbeiten“ und dann „Speichern“
     tippen. Gibt es keins, die Zeile in einem Rezept ergänzen.
  2. Die Zutatenliste auf der Rezeptseite ansehen.
  3. Auf der Einkaufsliste „2 kleine bis mittelgroße Zwiebeln“ eintippen.

  Passt, wenn: Im Rezept der Name „Kartoffeln“ mit der Angabe „mittelgroß bis groß“ steht und auf der Einkaufsliste der
  Text so, wie du ihn getippt hast. (Nr. 281)

**Paket 53 vom 22.12.2026 (Nr. 282)**

- [ ] 182. KI-Chat-Import: Stehen in jedem Schritt die Mengen, und sind Gerichtart und Küche gesetzt?
  1. In ChatGPT ein Rezept mit zwei Abschnitten besprechen, zum Beispiel einen Kuchen mit Teig und Guss, bei dem eine
     Zutat (etwa Zucker) in beiden vorkommt.
  2. In reciP „Rezept importieren“ → „Aus KI-Chat einfügen“ → „Prompt kopieren“ (den Prompt neu kopieren, der alte
     verlangt das nicht).
  3. Den Prompt im Chat senden, den Codeblock der Antwort kopieren, in reciP „Aus Zwischenablage einfügen“ und
     „Importieren“ tippen.
  4. Im Editor die Schritte, „Gerichtart“ und „Landesküche“ ansehen, dann „Übernehmen“.
  5. Auf „Jetzt kochen“ tippen und mit „Weiter“ durch alle Schritte gehen.
  6. Zurück auf der Rezeptseite die Portionen verdoppeln und den Kochmodus noch einmal durchgehen.

  Passt, wenn: Jeder Schritt die Zutaten mit Menge nennt und sagt, ob er zum Teig oder zum Guss gehört. Gerichtart und
  Küche sind gesetzt und passen zum Rezept. Im Kochmodus stehen unter „Dafür brauchst du“ die Mengen aus dem Schritt, bei
  doppelten Portionen im Text und darunter die doppelten. (Nr. 282)

**Paket 54 vom 22.12.2026 (Nr. 283)**

- [ ] 183. Schritte: Passt das Wort zur Zahl, wenn du die Portionen änderst?
  1. Ein Rezept öffnen, in dessen Schritten „1 Zwiebel“ oder „1 Ei“ steht. Gibt es keins, den Satz in einem Rezept
     ergänzen.
  2. Die Portionen verdoppeln, auf der Rezeptseite die Zutatenliste und die Schritte lesen.
  3. „Jetzt kochen“ tippen, mit „Weiter“ durch alle Schritte gehen und Text und „Dafür brauchst du“ vergleichen.
  4. Zurück auf der Rezeptseite die Portionen auf die Hälfte der ursprünglichen Zahl stellen und beides noch einmal
     ansehen.

  Passt, wenn: Bei doppelten Portionen „2 Zwiebeln“ oder „2 Eier“ steht und bei halben „½ Zwiebel“ oder „½ Ei“, in
  der Zutatenliste, im Schritt und unter „Dafür brauchst du“ gleich. Mit den ursprünglichen Portionen steht der Text wie im Rezept. Manche Wörter
  bleiben absichtlich unverändert. Bitte falsche Wörter mit dem ganzen Satz notieren. (Nr. 283)

## So geht es weiter

Der Ablauf (Runden, Freigaben, Auftrag und Übernahme eines Pakets, Handy-Prüfungen, nächste freie Nummern) steht in
[`status.md`](status.md) und in `CLAUDE.md` unter „Working agreement“.

- Vergebene Nummern in `DECISIONS.md`: Feedback-Runde 84–94,
  Usability-Test 100–119, Sammel-Chat 120–122, Pakete A/B 130–145, Paket 5 146–165, Mengen im Schritt 166–167, Startseite (Paket 1 vom 13.12.) 168–171, Profilbilder und „Mehr“ (Paket 2) 172–176, Link und Screenshots (Paket 3) 177–181, Darstellung (F8, F9) 182–183, Angefangene Imports (F10) 184–188, KptnCook-Fotos (F7) 189–193, Auswahlmodus (Paket 7) 194–195, Doppelter Import (Paket 8, F13) 196–198 (199 frei), Zutaten zuordnen (F14–F16) 200–203, Umbau A 204–205, Umbau B 206–207, Umbau C 208, Doku-Aufräumen 209, Paket 11 (F18–F20) 210–212, Paket 12 (F21, F22) 213–214, Paket 13 (F23) 215, Paket 14 (F25) 216, Paket 15 (F27) 217, Paket 16 (F24, F29, F30) 218, 220–221, Paket 14 (F26) 219, Paket 17 (F28) 222, Paket 18 (F31) 223–225, Nachtrag 226–227, Paket 19 (F32) 228, Paket 20 (F33) 229–230, Paket 21 (F34) 231, Paket 22 (F35) 232–234, Paket 23 (F36) 235–236, Paket 24 (F37) 237, Paket 25 238–240, Paket 26 241, Paket 27 (F38–F40) 242–243, Paket 28 (F42) 244, Paket 29 (F41) 245, Paket 30 (F44) 246, Paket 31 (F45) 247, Paket 32 (F46) 248, Paket 33 (F47) 249, Paket 34 (F48, F50, F51) 250–252, Paket 37 (F52) 253, Paket 38 (F53) 254, Paket 39 (F54) 255, Paket 40 (F55, F56) 256–257, Paket 41 (F57) 258, Paket 42 (F58) 259, Paket 43 260–263, Paket 45 (Wochenplan) 264–267, Paket 46 268, Paket 47 (F59) 269–270, Paket 48 (F60, F63) 271–274 und 277, Paket 49 (F61) 275, Paket 50 (F62) 276, Paket 51 (F64) 278, Paket 52 (F65–F68) 279–281, Paket 53 (F69) 282, Paket 54 (F70) 283, Paket 55 (Arbeitsablauf) 284, Paket 56 (Befehl `/runde`) 285. Handy-Prüfpunkte: 166–167 Paket 47, 168–173 und 178 Paket 48 (174–175 frei), 176 Paket 49, 177 Paket 50, 179 Paket 51, 180–181 Paket 52, 182 Paket 53, 183 Paket 54.
- Mit `/whats-new` (in jedem Chat mit diesem Repository) fasst Claude zusammen, was sich an der App seit einem
  Zeitpunkt geändert hat, z. B. `/whats-new seit gestern Abend` oder `/whats-new seit Paket 40`. Ohne Zeitangabe fragt
  der Chat nach. Der Befehl ändert nichts im Repository.
- Wenn eine Änderung die Bedienung verändert (etwa Knöpfe entfernen), die e2e-Hilfen in
  `apps/web/e2e/helpers.ts` mitziehen und die ganze e2e-Suite laufen lassen, nicht nur einzelne Tests.
