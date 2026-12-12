# Aufbau einer Rezeptseite prüfen

Manche Rezeptseiten liefern ihre Daten nicht im üblichen Format (schema.org), sondern in eigenen
Datenblöcken. Um dafür einen Import zu bauen, muss man wissen, wie diese Blöcke aufgebaut sind. Das
Prüfwerkzeug zeigt genau das, ohne den Inhalt der Seite weiterzugeben.

## Wo

In der App unter **Einstellungen → Import-Dienst**, ganz unten: **Aufbau einer Rezeptseite prüfen (für
Entwickler)**. Die Seite steht nicht in der Liste der Einstellungen. Direkt erreichbar ist sie unter der
App-Adresse mit `#/settings/developer` am Ende.

## So geht es

Es gibt zwei Wege. Einer reicht.

**Mit einem Link (am Handy am einfachsten)**

1. In der Rezept-App das Rezept öffnen, **Teilen → Link kopieren**.
2. In reciP auf der Prüfseite den Link in **Link zur Seite** einfügen.
3. **Aufbau über den Link prüfen** tippen. Der eigene Import-Dienst lädt die Seite einmal, so wie beim
   normalen Import, und schickt nur den Aufbau zurück.

Zeigt die App „Der Import-Dienst kennt diese Prüfung noch nicht“, ist der Import-Dienst noch nicht neu
veröffentlicht. Das passiert automatisch, sobald die Änderung in `main` ist.

**Mit dem Seitenquelltext (am Computer)**

1. Den Link im Browser öffnen.
2. Quelltext anzeigen: **Strg+U** (Mac: **Wahl+Befehl+U**). Alles markieren und kopieren.
3. In reciP auf der Prüfseite in **Oder Seitenquelltext einfügen** einfügen und **Quelltext auswerten**
   tippen. Der Text wird nur auf diesem Gerät ausgewertet.

Der Quelltext zeigt die Seite so, wie sie vom Server kommt, also auch so, wie der Import-Dienst sie
sieht. Das ist für den Import das Richtige.

## Was im Ergebnis steht

- Größe der Seite, Zahl der Überschriften, Listen und Absätze, wie viel sichtbarer Text da ist.
- Ob die Seite zur App einlädt oder ein Login verlangt (nur ja/nein).
- Welche Technik die Seite nutzt (z. B. Next.js). „Almost no text in the HTML“ heißt: Der Inhalt wird
  erst im Browser nachgeladen.
- Namen der Meta-Angaben (z. B. `og:image`), aber nicht ihr Inhalt.
- **JSON-LD** und **Microdata**: welche Typen (`Recipe`, `HowToStep`) und welche Felder.
- **Eingebettete Daten** (`__NEXT_DATA__`, `window.…`, JSON-Skripte): jedes Feld mit seiner Art, z. B.

  ```
  ingredients: array(9) of object
    quantity: number (in 7 of 9)
    measure: text
    ingredient: object
      title: object
        de: text
  ```

  `text` ist ein kurzer Text, `text:long` ein langer, `url-image` eine Bildadresse, `array(9)` eine Liste mit
  9 Einträgen, `(in 7 of 9)` heißt, das Feld fehlt bei manchen Einträgen.
- Bilder: wie viele, von wie vielen Servern, welche Dateiarten.

Nicht im Ergebnis: Texte, Zahlen, Adressen, IDs und Bilder der Seite. Feldnamen, die selbst nach Inhalt
aussehen (mit Leerzeichen, Umlauten oder als lange ID), werden durch `<key>` oder `<id>` ersetzt.
Trotzdem kurz drüberschauen, bevor du das Ergebnis weitergibst.

## Ergebnis weitergeben

**Teilen oder kopieren** tippen und den Text an die Person schicken, die den Import baut (z. B. in den
Chat mit Claude). Nicht ins Code-Repository legen; das Ergebnis gehört nicht in Testdaten.

## Für Entwickler: was danach passiert

1. Aus dem Bericht ein **erfundenes** Fixture mit demselben Aufbau schreiben (eigene Texte, Adressen unter
   `example.org`, IDs wie `invented-1`), z. B. `apps/worker/test/fixtures/<quelle>-embedded.html`.
2. Feldnamen in `apps/worker/src/lib/embedded-recipe.ts` (Listen `TITLE_KEYS`, `INGREDIENT_KEYS`, …) oder einen
   eigenen Extraktor anpassen, bis der Test das Fixture richtig liest.
3. `pnpm check` und `pnpm check:privacy` laufen lassen.

Der Bericht wird in `packages/shared/src/domain/page/structure.ts` erzeugt (Tests:
`packages/shared/test/page-structure.test.ts`, prüft auch, dass keine Werte im Bericht landen).
