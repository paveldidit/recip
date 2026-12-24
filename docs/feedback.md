# Gesammeltes Feedback

Fortlaufende Sammlung von Auffälligkeiten aus der Nutzung der App. Hier wird nur
notiert, noch nichts behoben. Neue Einträge werden unten angehängt und fortlaufend
nummeriert. Status: `offen`, `in Arbeit`, `erledigt`.

Gerät für alle Einträge, sofern nicht anders vermerkt: Google Pixel 9, Chrome, als App
auf dem Startbildschirm gespeichert.

Hinweis: Screenshots werden nicht ins Repository gelegt (Datenschutz und Urheberrecht,
siehe `CLAUDE.md`). Die Beschreibung der Screenshots steht jeweils im Eintrag.

---

## 1. Titel eines importierten Rezepts wird nicht richtig erkannt

- **Status:** erledigt (bis auf die Erkennung von hellem Text auf Fotos)
- **Datum:** 2026-12-09
- **Bereich:** Import über „Screenshots importieren“, Schritt „Zeilen zuordnen“
- **Beobachtung:** Der Titel steht im Originalscreenshot zweizeilig, in großer Schrift
  direkt auf dem Foto. Die App erkennt beide Zeilen als „Titel“. Die erste Zeile ist
  durch die Texterkennung verstümmelt (Buchstaben fehlen, einzelne Zeichen sind durch
  falsche ersetzt), die zweite Zeile ist korrekt. Das Titelfeld enthält dadurch beide
  Zeilen aneinandergehängt, mit dem Fehler am Anfang.
- **Vermutete Ursache:** Heller Text auf einem unruhigen Foto wird schlecht erkannt.
  Die Zeilen des Titels werden nicht zu einem Titel zusammengeführt.
- **Weiteres aus demselben Screenshot:**
  - Untertitel, Bewertungszeile („würden es wieder kochen“) und die Buttons der
    Originalapp wurden richtig auf „Ignorieren“ gesetzt.
  - Hinweis „In 5 Zeilen war ein Bruch nicht lesbar“: reciP setzt ½ ein. Im Original
    stehen bei einigen Zutaten andere Brüche (z. B. ¼ bei Zitrone und Chiliflocken).
    Die Mengen dieser Zeilen müssen von Hand korrigiert werden. Zu prüfen, ob die
    kleine, hochgestellte Bruchschreibweise der Originalapp erkannt werden kann.
- **Material:** Screenshots der Importansicht und des Originalrezepts (Titelbild,
  Schrittansicht mit Zutaten pro Schritt) liegen dem Chat bei, nicht im Repository.
- **Noch zu klären:** Ob es hilft, die Titelzeilen beim Import automatisch zu einem
  Titel zusammenzufassen und bei unsicherer Erkennung zu markieren.
- **Umsetzung:** Titelzeilen werden zu einem Titel zusammengefasst, eine unsicher gelesene
  Zeile zeigt „Text prüfen“, das Titelfeld einen Hinweis (`DECISIONS.md` Nr. 87). Geratene
  Brüche bleiben im Rezept markiert (Nr. 86). Brüche in kleiner Schrift werden gelesen, wenn
  die Texterkennung sie als hoch-/tiefgestellte Ziffern liefert, weitere verstümmelte Formen
  („Y,“, „1%;“) werden als geratenes ½ markiert.
- **Offen:** Heller Text auf Fotos wird weiterhin schlecht erkannt. Allgemeine
  Vorverarbeitung (Kontrast, Vergrößern) hat in einem Test nichts gebracht, eine
  Weiß-Maske für den oberen Bildbereich wäre möglich (Nr. 88), braucht aber echte Screenshots
  zum Prüfen.

## 2. Bildauswahl: Zurückscrollen auf dem Bild nicht möglich

- **Status:** erledigt
- **Datum:** 2026-12-09
- **Bereich:** Import über Screenshots, Schritt Bildzuschnitt (Auswahl 4:3 /
  Frei, darunter „Kein Foto ausgewählt“ und „Rezept anlegen“)
- **Beobachtung:** In der Bildauswahl lässt sich auf dem Bild selbst nicht wieder nach
  oben scrollen. Man muss die Bildauswahl ganz verlassen, um zurückzukommen. Der
  Zuschnittbereich zeigt den Screenshot des
  Originalrezepts im Hochformat. Er füllt fast die ganze Bildschirmhöhe aus. Die Seite
  ist nach unten gescrollt, die Auswahl der Bilder liegt oben außerhalb des Bildes.
  Wischt man auf dem Bild nach unten, bewegt sich die Seite nicht. Zurück nach oben
  kommt man nur über den Rand neben dem Bild oder indem man die Ansicht verlässt.
- **Vermutete Ursache:** Der Zuschnittbereich fängt die Wischgeste ab (Ziehen des
  Ausschnitts), und lässt sie nicht an die Seite weiter.
- **Weiteres aus demselben Screenshot:**
  - Das Bild ist ein kompletter Screenshot mit Statusleiste und Bedienelementen der
    Originalapp, nicht nur das Rezeptfoto. Der Ausschnitt muss selbst auf das Foto
    gelegt werden.
  - „Kein Foto ausgewählt“ steht unter dem Bild, obwohl der Zuschnittrahmen sichtbar
    ist. Unklar, ob der Rahmen erst bestätigt werden muss.
- **Material:** Screenshot der Bildauswahl liegt dem Chat bei, nicht im Repository.
- **Gerät:** Google Pixel 9, App in Google Chrome geöffnet und auf dem Startbildschirm
  gespeichert (installierte PWA).
- **Umsetzung:** Ursache war ein eigener Scrollbereich um das Bild mit
  `overscroll-behavior: contain`: die Wischgeste blieb darin hängen. Das Bild steht jetzt
  direkt in der Seite, Wischen auf dem Bild scrollt die Seite, nur Rahmen und Ecken nehmen
  die Geste an (`DECISIONS.md` Nr. 89). Mit Playwright im Handy-Format (Pixel 7, iPhone 14
  emuliert) geprüft, auf dem Pixel 9 noch nicht.

## 3. Menüleiste schiebt sich über die Tastatur

- **Status:** erledigt
- **Datum:** 2026-12-09
- **Bereich:** Import über Screenshots, Eingabe in „Zutaten“ (gilt vermutlich für alle
  Eingabefelder)
- **Beobachtung:** Beim Tippen in ein Textfeld öffnet sich die Bildschirmtastatur, und
  die untere Menüleiste liegt oberhalb der Tastatur mitten im Bild. Sie verdeckt Teile
  des Formulars, im Screenshot z. B. den Anfang des Feldes „Zubereitung“. Das
  Eingabefeld selbst bleibt sichtbar.
- **Unklar:** Ob das beabsichtigt ist. Während der Eingabe wird die Leiste nicht
  gebraucht, sie könnte ausgeblendet werden, solange die Tastatur offen ist.
- **Material:** Screenshot mit geöffneter Tastatur liegt dem Chat bei.
- **Umsetzung:** Die Leiste wird ausgeblendet, solange ein Textfeld Fokus hat und die
  sichtbare Höhe deutlich kleiner geworden ist (Tastatur offen). Der Abstand in der Seite
  bleibt, das Formular verschiebt sich nicht (`DECISIONS.md` Nr. 93). In Playwright mit
  verkleinertem Fenster nachgestellt; auf dem Pixel 9 mit echter Tastatur noch zu prüfen.

## 4. Rezeptbild hinzufügen: unklar, wann ein Bild übernommen ist

- **Status:** erledigt
- **Datum:** 2026-12-09
- **Bereich:** Import über Screenshots, Bildzuschnitt (siehe Eintrag 2)
- **Beobachtung:** Es ist nicht erkennbar, wann ein Bereich als Rezeptbild
  ausgewählt und gespeichert ist und wann nicht. Der Hinweis „Kein Foto ausgewählt“
  bleibt neben dem sichtbaren Zuschnittrahmen stehen. Beim ersten Versuch wurde das
  Bild nicht übernommen.
- **Wunsch:** Ein deutlicher Schritt „Bereich übernehmen“ und danach eine sichtbare
  Bestätigung, z. B. eine Vorschau des gewählten Bildes mit der Möglichkeit, es zu
  ändern oder zu entfernen.
- **Noch zu klären:** Was beim ersten Versuch genau passiert ist (kein Bild im
  Rezept, oder falscher Ausschnitt).
- **Umsetzung:** Neue Schaltfläche „Ausschnitt übernehmen“ direkt am Rahmen. Danach steht
  eine Vorschau des Rezeptbilds mit „Ändern“ und „Entfernen“; „Kein Rezeptbild übernommen“
  erscheint nur, wenn keins übernommen ist. Ein gesetzter, nicht übernommener Rahmen wird bei
  „Rezept anlegen“ übernommen. Schlägt das Ausschneiden fehl, steht jetzt eine Meldung da
  (`DECISIONS.md` Nr. 90). Ein Playwright-Test prüft den Ablauf bis „Rezept anlegen“ und
  dass das Rezept das Bild hat.
- **Ursache des ersten Versuchs:** nicht sicher geklärt. Vorher wurde der Ausschnitt still im
  Hintergrund erzeugt; ging das schief, blieb der Rahmen stehen und das Bild fehlte ohne
  Hinweis. Falls die neue Fehlermeldung auf dem Pixel 9 erscheint, bitte notieren, mit
  welchem Bild.

## 5. Rezepte per Foto hinzufügen (z. B. aus Kochbüchern)

- **Status:** erledigt (Kamera und Texte; Erkennung von Kochbuchseiten noch zu testen)
- **Datum:** 2026-12-09
- **Bereich:** Import, Benennung und gegebenenfalls Erweiterung
- **Wunsch:** Rezepte sollen auch über Fotos erfasst werden können, zum Beispiel von
  Seiten in Kochbüchern.
- **Stand im Code (nur gelesen, nicht getestet):** Die Dateiauswahl im Screenshot-Import
  nimmt alle Bilddateien an (`accept="image/*"`). Fotos lassen sich also vermutlich
  schon auswählen. Die Texte sprechen aber überall nur von „Screenshots“ (Menüpunkt,
  Seitentitel, Hinweise), und der Ablauf ist auf Screenshots aus Rezept-Apps
  ausgelegt.
- **Entschieden:** Fotos müssen auch direkt aus der App aufgenommen werden können, nicht
  nur als vorhandene Datei gewählt. Das gilt für den Einzel- und den Stapel-Import.
  Getestet auf dem Pixel 9 (Chrome, installierte App): Die Dateiauswahl bietet keine
  Kamera an, es lassen sich nur vorhandene Fotos wählen. Die Kamera braucht also
  eine eigene Schaltfläche.
- **Offene Fragen:**
  - Reicht die Texterkennung für fotografierte Seiten? Kochbuchseiten haben oft mehrere
    Spalten, Zutaten neben der Zubereitung, Zierschrift, Schatten und gewölbtes Papier.
  - Soll das Foto der Seite auch als Rezeptbild nutzbar sein, oder ein Ausschnitt davon
    (siehe Eintrag 4)?
- **Mögliche Umsetzung:** Zuerst nur die Benennung ändern, z. B. „Fotos und Screenshots“,
  und mit echten Kochbuchseiten ausprobieren, bevor die Erkennung erweitert wird.
- **Umsetzung:** Schaltfläche „Foto aufnehmen“ im Einzel- und im Stapel-Import, sie öffnet
  die Kamera direkt (`capture="environment"`). Menüpunkte, Titel und Hinweise heißen „Fotos und
  Screenshots“ (`DECISIONS.md` Nr. 91). Die Texterkennung läuft weiter auf dem Gerät.
- **Noch zu testen auf dem Pixel 9:** ob „Foto aufnehmen“ in der installierten App die Kamera
  öffnet, und wie gut die Erkennung bei echten Kochbuchseiten ist (siehe Abschlussbericht).

## 6. Startseite: „+“ öffnet nur eine Auswahl, direkte Schaltflächen gewünscht

- **Status:** erledigt
- **Datum:** 2026-12-09
- **Bereich:** Startseite, Kopfzeile oben rechts
- **Beobachtung:** Oben rechts gibt es zwei Schaltflächen: Ansicht ändern und „+“. Das
  „+“ öffnet ein Blatt „Rezept hinzufügen“ mit „Importieren“ und „Neues Rezept“. Es
  braucht also zwei Schritte, bis man ein Rezept anlegt oder importiert.
- **Wunsch:** Das Blatt entfällt. Oben rechts stehen stattdessen drei Schaltflächen
  nebeneinander: Ansicht ändern, Neues Rezept, Rezept importieren. Jede mit
  Symbol und `aria-label`, damit sie eindeutig und gut treffbar bleiben.
- **Zu prüfen:** Ob drei Schaltflächen neben der Begrüßung auf dem Pixel 9 genug Platz
  haben (Kopfzeile mit Name „reciP“ und Begrüßung). Ob das Blatt an anderer Stelle
  (z. B. leere Startseite) ebenfalls genutzt wird.
- **Material:** Screenshot mit geöffnetem Blatt liegt dem Chat bei.
- **Umsetzung:** Das Blatt ist entfernt. Oben rechts stehen Ansicht ändern, Neues Rezept und
  Rezept importieren als eigene Schaltflächen (je 44 px, mit `aria-label`). Auf 360 px Breite
  passt das neben „reciP“ und die Begrüßung. Das Blatt wurde nur an dieser Stelle genutzt, die
  leere Startseite hatte schon direkte Links (`DECISIONS.md` Nr. 92).

## 7. Weißer Balken am unteren Bildschirmrand

- **Status:** erledigt (Prüfung auf dem Pixel 9 steht aus)
- **Datum:** 2026-12-09
- **Bereich:** gesamte App, installierte Version auf dem Startbildschirm
- **Beobachtung:** Unter der App ist ein weißer Balken sichtbar, in dem nur die
  Navigationsgeste des Handys liegt. Er tritt in allen Ansichten auf. Die dunkle App
  endet oberhalb davon.
- **Verlauf:** Anfangs gab es auch oben einen hellen Balken (Statusleiste). Der ist
  nach der Umstellung von `theme-color` weg. Der untere Balken ist geblieben, auch
  nach Löschen und erneutem Hinzufügen der App vom Startbildschirm. Ein
  Zwischenspeicher der alten Installation ist damit als Ursache ausgeschlossen.
- **Frühere Einschätzung:** In `docs/DECISIONS.md` (Eintrag 61) steht, die
  Navigationsleiste von Android lasse sich aus einer Web-App nicht zuverlässig
  einfärben. Das war eine Annahme, keine Prüfung. Der Eintrag erwähnt nicht,
  dass der Balken auf dem Pixel 9 trotzdem stört.
- **Getestet:** Der Balken ist im Dunkelmodus (Handy und App) weiß und im Hellmodus
  ebenfalls deutlich als eigener Streifen erkennbar, nur mit weniger Farbunterschied.
  Die Ursache liegt also nicht an der Hell/Dunkel-Einstellung, sondern daran, dass
  der Streifen unter der App nie die App-Farbe hat.
- **Ideen zum Prüfen (nichts davon ausprobiert):**
  - `theme-color` getrennt für hell und dunkel angeben (`media`-Attribut), damit es
    zur Systemeinstellung passt.
  - Die App bis unter die Systemleiste zeichnen (Vollbild-Layout mit
    `viewport-fit=cover` ist gesetzt) und den App-Hintergrund dort durchscheinen
    lassen.
  - Als Ausweg: Hell als Standard lassen und den Balken akzeptieren, wenn nichts davon
    wirkt.
- **Material:** Der Balken ist auf den Screenshots dieser Sitzung sichtbar.
- **Ursache (geprüft, soweit ohne Gerät möglich):** Chrome färbt die Navigationsleiste der
  installierten App mit `theme_color` aus dem Manifest. Dort steht fest Weiß (`#FFFFFF`). Das
  `theme-color` der Seite, das bei der Statusleiste geholfen hat, wirkt unten nicht. Die Seite
  selbst ist bis zum Rand in der App-Farbe gezeichnet, Layout und Höhen sind nicht die Ursache
  (`DECISIONS.md` Nr. 94, Nr. 61 korrigiert).
- **Umsetzung:** Das Manifest nimmt jetzt den App-Hintergrund (Standard-Schema, hell) statt
  Weiß. Im hellen Modus hebt sich die Leiste damit nicht mehr ab. Im Dunkelmodus oder mit einem
  anderen Farbschema bleibt sie hell, weil das Manifest nur eine Farbe kennt (`DECISIONS.md`
  Nr. 94). Auf dem Handy wirkt das erst, wenn Chrome die installierte App aktualisiert (bis zu
  etwa einem Tag) oder nach Löschen und erneutem Hinzufügen zum Startbildschirm.

## 8. Kochmodus: Butter erscheint bei einem Schritt, in dem sie nicht vorkommt

- **Status:** erledigt
- **Datum:** 2026-12-09
- **Bereich:** Kochmodus, Kasten „Dafür brauchst du“ (Schritt 3 von 15)
- **Beobachtung:** Der Schritt lautet „Süßkartoffel schälen und in Stücke schneiden.“
  Der Kasten darunter zeigt „Süßkartoffeln 1 ½“ und „Butter 30 g“. Butter kommt in
  diesem Schritt nicht vor. Sie wird im Original erst in Schritt 9 gebraucht.
- **Zweite Auffälligkeit im selben Kasten:** Die Menge der Süßkartoffeln ist 1 ½. Im
  Original steht 1 ⅓. Das ist eine der Mengen, bei denen der Import den Bruch nicht
  lesen konnte und ½ eingesetzt hat (siehe Eintrag 1). Die Menge ist damit falsch,
  und der Hinweis „Menge prüfen“ ist im Kochmodus nicht mehr sichtbar.
- **Ursache (aus Code und Katalog abgeleitet, Nachvollzug der Regeln, nicht in der App nachgestellt):** Die Bearbeitung zeigt
  den Schritttext und die Zutatenzeile „30g Butter“ richtig. Der Fehler liegt in der
  Zuordnung im Kochmodus (`ingredientsForStep` in
  `packages/shared/src/domain/recipes/step-ingredients.ts`). Der Katalog-Eintrag
  „Butter“ (`ingredients.base.json`) hat das Synonym „butter in stücken“. Die Zuordnung
  nimmt bei Namen mit mehreren Wörtern zusätzlich das letzte Wort allein als Suchbegriff.
  Aus „butter in stücken“ wird so „stücken“. Der Schritt enthält „Stücke“, das passt
  zu „stücken“, und Butter wird angezeigt. Dasselbe kann bei anderen Synonymen mit
  Mengen- oder Formwörtern am Ende passieren.
- **Weitere Auffälligkeiten aus den Screenshots der Bearbeitung:**
  - Mengen mit falschem Bruch (Import hat ½ eingesetzt, Original in Klammern):
    Zitrone ½ (¼), Süßkartoffeln 1 ½ (1 ⅓), Chiliflocken ½ TL (¼ TL). Das sind
    drei der fünf gemeldeten Zeilen. In der Zutatenliste ist nicht gekennzeichnet,
    welche Mengen geraten sind.
  - „15g Cashewmus“ wird dem Katalogeintrag „Cashewkerne“ zugeordnet (Hinweis „→
    Cashewkerne“). Cashewmus ist eine andere Zutat. Ursache: „cashewmus“ steht als
    Synonym bei Cashewkerne. Das wirkt sich auf Einkaufsliste und Vorräte aus.
  - Zutatenzeilen sind uneinheitlich geschrieben („30g“, „2EL“, „4 EL“). Die Vorschau
    erkennt sie trotzdem richtig.
- **Zu prüfen:**
  - Ob es weitere Katalog-Synonyme gibt, die auf Wörter enden, die in Schritttexten
    häufig vorkommen (Stücke, Scheiben, Würfel).
  - Ob das Zusatzwort im Synonym überhaupt als eigener Suchbegriff gelten soll.
- **Material:** Screenshot des Kochmodus und Screenshot des Originals (Zutatenliste mit
  Mengen) liegen dem Chat bei.
- **Umsetzung:** Für den Kochmodus zählt bei Namen aus mehreren Wörtern nur noch das
  Hauptwort als eigener Suchbegriff, keine Form- oder Zubereitungswörter wie „Stücke“,
  „zum Braten“ oder „gemahlen“ (`DECISIONS.md` Nr. 84). Cashewmus und ähnliche Produkte
  (Kokosmus, Sardellenpaste, Balsamicocreme) sind eigene Zutaten (Nr. 85). Geratene Mengen
  bleiben in Zutatenliste, Kochmodus und Editor als „Menge geraten“ markiert, bis die Zeile
  geändert wird (Nr. 86). Bereits importierte Rezepte haben die Markierung nicht; dort die
  Mengen einmal von Hand prüfen und das Rezept mit Cashewmus einmal im Editor speichern, damit
  sie neu zugeordnet wird.

## 9. Wochenplan mit Kalender

- **Status:** umgesetzt in Paket 45 (Branch `claude/meal-plan-1797940848`, `DECISIONS.md` Nr. 264–267), auf dem Handy
  noch nicht geprüft (Prüfpunkte 155–158 in `handover-index.md`)
- **Datum:** 2026-12-22
- **Bereich:** neue Seite, eigener Eintrag in der Menüleiste unten
- **Wunsch:** Rezepte auswählen und in einem Kalender eintragen, zum Beispiel heute Mittagessen
  und Abendessen, morgen Mittagessen und Abendessen.
- **Vorbereitet:** Die Sammlung `mealPlan` ist im Datenmodell vorgesehen (`ARCHITECTURE.md`).
- **Festgelegt (22.12.2026):**
  - Die Menüleiste bekommt einen sechsten Eintrag, die fünf bisherigen bleiben.
  - Pro Tag gibt es Frühstück, Mittagessen und Abendessen. Jede Mahlzeit kann leer bleiben.
  - Die Zutaten einer ganzen Woche lassen sich auf einmal auf die Einkaufsliste setzen.
- **Zu prüfen:** Ob sechs Einträge mit Beschriftung auf 360 px Breite und mit großer Schrift passen. Ergebnis im
  Browser: Sie passen bei 100 % und 200 % auf 360 und 412 px, jedes Wort ganz (Nr. 267).
- **Festgelegt bei der Umsetzung (22.12.2026):** Eintrag „Plan“ mit Kalender-Symbol direkt nach „Rezepte“. Tage
  untereinander, Woche ab Montag, heute hervorgehoben, frei blättern mit „Diese Woche“. Eintragen aus dem Plan (Rezept
  suchen oder kurzer Text ohne Rezept) und auf der Rezeptseite über „In den Wochenplan“; mehrere Einträge je Mahlzeit.
  Ein Tipp auf einen Eintrag öffnet ein Blatt mit Portionen, „Rezept öffnen“, „Verschieben“ und „Löschen“ (mit
  „Rückgängig“). „Woche auf die Einkaufsliste“ öffnet ein Blatt mit den Rezepten ab heute, schon gesetzte sind markiert und
  nicht angehakt. Startseite und Kochmodus bleiben ohne Plan.

## Rückmeldungen ab F37 (Kurzfassung)

Einzelheiten stehen in `handover-index.md` unter „Was live ist“. Die Prüfpunkte fürs Handy stehen dort bis Paket 54,
neuere auf der privaten Prüfseite (siehe `status.md`).

| Nr. | Thema | Paket | Status |
|---|---|---|---|
| F37 | Einkaufsliste springt nicht mehr beim Sync | 24 | umgesetzt |
| F38–F40 | Einkaufsliste: Einträge bearbeiten, Menge vorn | 27 | umgesetzt |
| F41 | Foto einfügen auf dem iPhone | 29 | umgesetzt |
| F42 | Einkaufsliste nach Läden | 28 | umgesetzt |
| F43 | reciP fehlte nach einer Neuinstallation in der App-Übersicht | – | durch Neustart des Handys erledigt, keine Änderung |
| F44 | Prüfzeile zur Balkenfarbe | 30 | umgesetzt, mit Paket 38 wieder entfernt; der Balken bleibt |
| F45 | Schriftgröße des Handys | 31 | umgesetzt |
| F46 | Screenshot aus sozialen Netzwerken | 32 | umgesetzt |
| F47 | Frage beim Zurückgehen auf der Seite | 33 | umgesetzt |
| F48 | Salz, Pfeffer, Öl und Wasser im Kochmodus | 34 | umgesetzt |
| F49 | KptnCook-Nummernkreis ragt unten ins Schrittfoto | – | vom Nutzer abgelehnt, bleibt so |
| F50 | KI-Chat: Zeiten immer angeben | 34 | umgesetzt |
| F51 | Filter „Gerichtart“ | 34 | umgesetzt, auf der Startseite seit Paket 43 als Reiter |
| F52 | Einkaufen als | 37 | umgesetzt |
| F53 | App-Stand unter „Einstellungen“ | 38 | umgesetzt |
| F54 | Symbole in den Rezept-Kacheln | 39 | umgesetzt |
| F55, F56 | Einkaufsliste: Rezept aus dem Eintrag, Platz beim Abhaken | 40 | umgesetzt |
| F57 | Angaben ergänzen | 41 | umgesetzt |
| F58 | Zählwörter vor Zahlen im Schritt | 42 | umgesetzt |
| F59 | Vier weitere Farbschemata | 47 | umgesetzt |
| F60 | Eigene Farbpaletten | 48 | umgesetzt |
| F61 | Lange Wörter bei großer Schrift, drei Zeilen Titel in der Rezeptliste | 49 | umgesetzt |
| F62 | Reste bei großer Schrift, Knöpfe unter dem Text bei den Schrittfotos im Editor | 50 | umgesetzt |
| F63 | Farbkarten unter „Darstellung“ enger, drei je Reihe | 48 | umgesetzt |
| F64 | Läden auf der Einkaufsliste nach Zahl der offenen Einträge sortieren | 51 | umgesetzt |
| F65 | Zutaten aus dem passenden Abschnitt im Kochmodus | 52 | umgesetzt |
| F66 | Was nebenher backt oder kocht, nicht unter „Dafür brauchst du“ | 52 | umgesetzt |
| F67 | „etwas Öl“ im Kochmodus nur mit Namen | 52 | umgesetzt |
| F68 | „Mittelgroße bis große Kartoffeln“ richtig lesen | 52 | umgesetzt |
| F69 | KI-Chat: Mengen in jedem Schritt, Gerichtart und Küche immer angeben | 53 | umgesetzt |
| F70 | Mehrzahl im Schritt-Text und in der Zutatenliste beim Ändern der Portionen | 54 | umgesetzt |
| F71 | Überschrift im Schritt („Für Pasta und Gemüse“) nicht als Zutat zeigen | 59 | umgesetzt |
| F72 | KI-Chat: Zutatengruppe im Schritt nur nennen, wenn es sonst unklar ist | 60 | umgesetzt |
