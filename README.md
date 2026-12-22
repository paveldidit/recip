# reciP

**reciP** ist eine private Rezept-App für zwei Personen, auf Android und iPhone. Sie funktioniert
auch ohne Internet und gleicht die Daten automatisch zwischen beiden Handys ab.

> Einrichtung: siehe **[SETUP.md](SETUP.md)** (Schritt für Schritt, ohne Programmierkenntnisse).

## Was reciP kann

- **Rezepte sammeln:** per Link (Chefkoch, Pickup Limes, viele Rezept-Blogs), per Screenshot
  (z. B. aus KptnCook, mit Texterkennung direkt auf dem Handy), viele Links auf einmal
  (Massen-Import mit Warteschlange) oder von Hand. Neue Rezepte landen erst unter
  **Neu importiert**, damit du sie in Ruhe prüfen kannst.
- **Ansehen:** große Bilder, klare Schrift, Salbeitöne. Hell, dunkel oder wie am Handy eingestellt
  (**Mehr → Einstellungen → Darstellung**). Dort lassen sich auch eigene Farbpaletten anlegen. Rezepte ohne Bild bekommen einen Platzhalter.
- **Finden:** Suche (Lupe oben rechts, verzeiht Tippfehler), Reiter für die Gerichtart (Frühstück, Hauptgericht, Salat …), Filter (vegan/vegetarisch, Landesküche, warm/kalt,
  Favoriten, Zeit, Sammlung) und Sortierung (zuletzt hinzugefügt, alphabetisch, zuletzt gekocht,
  lange nicht gekocht, Bewertung).
- **Kochen:** Portionen umrechnen, Zutaten abhaken, **Kochmodus** Schritt für Schritt mit großer
  Schrift, passenden Zutaten pro Schritt und **Timern** (mehrere gleichzeitig). Der Bildschirm bleibt an.
  Timer laufen weiter, wenn man den Kochmodus verlässt, und stehen dann oben auf jeder Seite.
- **Merken:** Favoriten, Sterne-Bewertung pro Person, gemeinsame Notizen, „Heute gekocht“-Verlauf, eigene **Sammlungen**.
- **Gelöscht ist nicht gleich weg:** Gelöschte Rezepte liegen 30 Tage unter Mehr → Zuletzt gelöscht. Notizen und Einkaufs-Einträge lassen sich direkt nach dem Löschen mit „Rückgängig“ zurückholen.
- **Überrasch mich:** Zufallsrezept passend zu den gesetzten Filtern.
- **Was muss weg?** Zutaten eingeben, die verbraucht werden sollen – reciP zeigt passende Rezepte
  und was noch fehlt (fehlende Zutaten mit einem Tipp auf die Einkaufsliste).
- **Einkaufsliste:** gemeinsam, offline nutzbar, gleiche Zutaten werden zusammengerechnet
  (200 g + 100 g Mehl = 300 g Mehl).
- **Teilen:** Rezept oder nur die Zutaten als Text verschicken.
- **Englische Rezepte** bleiben englisch. Mengen werden in Gramm/Milliliter und °C umgerechnet, auch im
  Zubereitungstext (cups, oz, lb). Zutaten zeigt reciP in Zutatenliste, Kochmodus und Einkaufsliste mit
  deutschem Namen an (z. B. „jasmine rice“ → „Jasminreis“). Abschaltbar unter **Einstellungen → Darstellung**.
- **Tags** werden vereinheitlicht: „nut free“, „nussfrei“ und „Ohne Nüsse“ werden zu „Ohne Nüsse“.
- **Sicherung:** alle Daten als Datei exportieren und wieder importieren.
- **Optional mit KI** (eigener Anthropic-Schlüssel, kostet pro Anfrage wenige Cent): Screenshots genauer
  erkennen, importierte Rezepte aufräumen, Rezeptideen für Reste, Ersatz für fehlende Zutaten.
  Ohne Schlüssel sind diese Knöpfe unsichtbar. Einrichtung: `SETUP.md`, Schritt 6.5.

## So benutzt du reciP

- Unten ist die Navigation: **Rezepte**, **Zufall**, **Reste**, **Einkauf**, **Mehr**.
- **Neues Rezept:** Auf der Startseite oben rechts holt **Importieren** ein Rezept (Link, Fotos, Screenshots),
  **Erstellen** öffnet ein leeres Rezept zum Selbsteintippen. Den Import gibt es auch unter **Mehr → Rezept importieren**.
  Auf Android geht es auch direkt aus dem Browser: **Teilen → reciP**. Auf dem iPhone den Link
  kopieren und in reciP **Einfügen** tippen.
- **Screenshots:** Auf Android in Google Fotos oder der Galerie die Bilder auswählen und **Teilen → reciP**
  tippen, dann öffnet sich der Screenshot-Import. Auf dem iPhone geht das nicht (Apple erlaubt Web-Apps
  keinen Eintrag im Teilen-Menü). Dort das Bild in Fotos kopieren und in reciP
  **Aus Zwischenablage einfügen** tippen, oder die Screenshots über **Screenshots wählen** holen.
- **Unbekannte Zutaten** (rot markiert) kannst du beim Prüfen einer vorhandenen Zutat zuordnen oder neu anlegen.
  reciP merkt sich das für das nächste Mal.
- **Hilfe:** Unter **Mehr → Hilfe** stehen kurze Erklärungen zu Wischen, Timern, Einkaufsliste, Sync und Sicherung.
- **Sync-Status** steht unter **Mehr** (und in der Einkaufsliste): „Synchronisiert“, „Offline – X Änderungen ausstehend“ oder ein Hinweis, was zu tun ist.

## Datenschutz

- Dieses Code-Repository ist öffentlich und enthält **nur den App-Code** – keine Rezepte, keine Bilder, keine Namen.
- Rezepte, Bilder, Einkaufsliste und Bewertungen liegen **nur** auf den beiden Handys und im **privaten** Daten-Repository.
- Der Import-Dienst bei Cloudflare speichert nichts.
- Nur wenn du KI-Funktionen eingeschaltet hast und einen KI-Knopf antippt, schickt der Import-Dienst
  die dafür nötigen Daten (z. B. die Screenshots oder die Zutaten) an Anthropic.
- Alle Schlüssel und Tokens, wo sie liegen und was im Notfall zu tun ist:
  [docs/secrets-and-privacy.md](docs/secrets-and-privacy.md).

## Für Entwickler bzw. KI-Sessions

Technische Details: [CLAUDE.md](CLAUDE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
Erweiterungen: [docs/extending/](docs/extending/), Entscheidungen: [docs/DECISIONS.md](docs/DECISIONS.md).
