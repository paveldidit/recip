# reciP

**reciP** ist eure private Rezeptsammlung für zwei – als App auf Android und iPhone, komplett
offline nutzbar und automatisch zwischen beiden Handys abgeglichen.

> Einrichtung: siehe **[SETUP.md](SETUP.md)** (Schritt für Schritt, ohne Programmierkenntnisse).

## Was reciP kann

- **Rezepte sammeln:** per Link (Chefkoch, Pickup Limes, viele Rezept-Blogs), per Screenshot
  (z. B. aus KptnCook, mit Texterkennung direkt auf dem Handy), viele Links auf einmal
  (Massen-Import mit Warteschlange) oder von Hand. Neue Rezepte landen erst im
  **Import-Posteingang**, damit ihr sie in Ruhe prüfen könnt.
- **Schön ansehen:** große Bilder, klare Schrift, ruhige Salbeitöne. Rezepte ohne Bild bekommen einen passenden Platzhalter.
- **Finden:** Suche (verzeiht Tippfehler), Filter (vegan/vegetarisch, Küche, warm/kalt,
  Favoriten, Zeit, Sammlung) und Sortierung (zuletzt hinzugefügt, alphabetisch, zuletzt gekocht,
  lange nicht gekocht, Bewertung).
- **Kochen:** Portionen umrechnen, Zutaten abhaken, **Kochmodus** Schritt für Schritt mit großer
  Schrift, passenden Zutaten pro Schritt und **Timern** (mehrere gleichzeitig). Der Bildschirm bleibt an.
- **Merken:** Favoriten, Sterne-Bewertung pro Person, gemeinsame Notizen, „Heute gekocht“-Verlauf, eigene **Sammlungen**.
- **Überrasch mich:** Zufallsrezept passend zu den gesetzten Filtern.
- **Was muss weg?** Zutaten eingeben, die verbraucht werden sollen – reciP zeigt passende Rezepte
  und was noch fehlt (fehlende Zutaten mit einem Tipp auf die Einkaufsliste).
- **Einkaufsliste:** gemeinsam, offline nutzbar, gleiche Zutaten werden zusammengerechnet
  (200 g + 100 g Mehl = 300 g Mehl).
- **Teilen:** Rezept oder nur die Zutaten als Text verschicken.
- **Englische Rezepte** bleiben englisch, Mengen werden aber automatisch in Gramm/Milliliter und °C umgerechnet.
- **Sicherung:** alle Daten als Datei exportieren und wieder importieren.
- **Optional mit KI** (eigener Anthropic-Schlüssel, kostet pro Anfrage wenige Cent): Screenshots genauer
  erkennen, importierte Rezepte aufräumen, Rezeptideen für Reste, Ersatz für fehlende Zutaten.
  Ohne Schlüssel sind diese Knöpfe unsichtbar. Einrichtung: `SETUP.md`, Schritt 6.5.

## So benutzt ihr reciP

- Unten ist die Navigation: **Rezepte**, **Zufall**, **Reste**, **Einkauf**, **Mehr**.
- **Neues Rezept:** auf der Startseite oben rechts auf **+**, oder unter **Mehr → Rezept importieren**.
  Auf Android geht es auch direkt aus dem Browser: **Teilen → reciP**. Auf dem iPhone den Link
  kopieren und in reciP **Einfügen** tippen.
- **Unbekannte Zutaten** (rot markiert) könnt ihr beim Prüfen einer vorhandenen Zutat zuordnen oder neu anlegen.
  reciP merkt sich das für das nächste Mal.
- **Sync-Status** steht unter **Mehr** (und in der Einkaufsliste): „Synchronisiert“, „Offline – X Änderungen ausstehend“ oder ein Hinweis, was zu tun ist.

## Datenschutz

- Dieses Code-Repository ist öffentlich und enthält **nur den App-Code** – keine Rezepte, keine Bilder, keine Namen.
- Eure Rezepte, Bilder, Einkaufsliste und Bewertungen liegen **nur** auf euren Handys und in eurem **privaten** Daten-Repository.
- Der Import-Dienst bei Cloudflare speichert nichts.
- Nur wenn ihr KI-Funktionen eingeschaltet habt und einen KI-Knopf antippt, schickt der Import-Dienst
  die dafür nötigen Daten (z. B. die Screenshots oder die Zutaten) an Anthropic.
- Alle Schlüssel und Tokens, wo sie liegen und was im Notfall zu tun ist:
  [docs/secrets-and-privacy.md](docs/secrets-and-privacy.md).

## Für Entwickler bzw. KI-Sessions

Technische Details: [CLAUDE.md](CLAUDE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
Erweiterungen: [docs/extending/](docs/extending/), Entscheidungen: [docs/DECISIONS.md](docs/DECISIONS.md).
