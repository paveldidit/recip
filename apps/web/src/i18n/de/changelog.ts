/**
 * "Neu in reciP" (decision 268): what changed in the app, one entry per package with visible changes, newest first.
 *
 * Rules for new entries: German, short, two to five points about what you see or do differently; fixed bugs start
 * with "Behoben:". No technical words, no PR, decision or check numbers, no file names. The `id` never changes once
 * published (phones remember the last one they showed); put the new entry at the top.
 */
export interface ChangelogEntry {
  /** Stable id, e.g. "paket-46". */
  id: string;
  /** Day the change went live, ISO date "2026-12-22". */
  date: string;
  title: string;
  items: string[];
}

export const changelogEntries: ChangelogEntry[] = [
  {
    id: 'paket-60',
    date: '2026-12-24',
    title: 'Prompt für den KI-Chat',
    items: [
      'Mit dem neuen Prompt unter „Aus KI-Chat einfügen“ soll nicht mehr jeder Schritt mit „Für Pasta und Gemüse“ oder Ähnlichem beginnen.',
      'Kopier den Prompt dafür neu. Schon importierte Rezepte bleiben, wie sie sind.',
    ],
  },
  {
    id: 'paket-59',
    date: '2026-12-23',
    title: 'Zutaten im Kochmodus',
    items: [
      'Behoben: Beginnt ein Schritt mit „Für Pasta und Gemüse“, steht die Pasta nicht mehr in jedem Schritt unter „Dafür brauchst du“.',
      'Behoben: Steht Nudelwasser in der Zutatenliste, erscheint daneben nicht noch einmal „Wasser“.',
      'Behoben: Bei „1 EL Zitronensaft oder Apfelessig“ ändert sich die Menge im Schritt jetzt mit den Portionen.',
    ],
  },
  {
    id: 'paket-58',
    date: '2026-12-23',
    title: 'Wischen auf der Einkaufsliste',
    items: [
      'Behoben: Wischst du einen Eintrag nach links, bleibt sein Name neben dem Papierkorb stehen.',
      'Behoben: Auch schnelles Wischen zeigt den Papierkorb. Tippst du darauf, verschwindet der Eintrag sofort.',
    ],
  },
  {
    id: 'paket-57',
    date: '2026-12-23',
    title: 'Sicherung teilen',
    items: [
      'Behoben: „Datei teilen“ unter „Daten sichern“ zeigt auf Android keine Fehlermeldung mehr.',
      'Die geteilte Sicherung ist eine Textdatei (.txt). „Datei importieren“ liest sie genauso wie die heruntergeladene Datei.',
    ],
  },
  {
    id: 'paket-54',
    date: '2026-12-22',
    title: 'Mengen im Schritt',
    items: ['Behoben: Änderst du die Portionen, steht im Schritt und in der Zutatenliste jetzt „2 Zwiebeln“ statt „2 Zwiebel“.'],
  },
  {
    id: 'paket-53',
    date: '2026-12-22',
    title: 'Rezepte aus dem KI-Chat',
    items: [
      'Der Prompt unter „Aus KI-Chat einfügen“ ist neu: Die KI nennt in jedem Schritt die Mengen und wählt Gerichtart und Küche. Kopier ihn dafür neu.',
      'Gespeicherte Rezepte bleiben, wie sie sind.',
    ],
  },
  {
    id: 'paket-52',
    date: '2026-12-22',
    title: 'Zutaten im Kochmodus',
    items: [
      'Behoben: Steht eine Zutat in mehreren Abschnitten, zeigt der Kochmodus die aus dem passenden Abschnitt. Ist unklar, welcher gemeint ist, stehen beide mit ihrem Abschnitt da.',
      'Behoben: Was nebenher backt oder kocht, steht nicht mehr unter „Dafür brauchst du“.',
      'Bei „etwas Öl“ steht im Kochmodus nur noch der Name, keine Menge.',
      'Behoben: Angaben wie „mittelgroße bis große Kartoffeln“ werden richtig gelesen.',
    ],
  },
  {
    id: 'paket-51',
    date: '2026-12-22',
    title: 'Läden auf der Einkaufsliste',
    items: [
      'Auf der Einkaufsliste stehen die Läden mit den meisten offenen Einträgen vorn, Läden ohne Einträge hinten. „Ohne Laden“ wird mitsortiert.',
      'Sortiert wird beim Öffnen der Einkaufsliste. Beim Abhaken bleiben die Reiter an ihrem Platz.',
      'Behoben: Nach dem Löschen eines Ladens war „Rückgängig“ vom Blatt „Läden“ verdeckt. Die Meldung steht jetzt unten im Blatt.',
    ],
  },
  {
    id: 'paket-48',
    date: '2026-12-22',
    title: 'Eigene Farbpaletten',
    items: [
      'Unter „Einstellungen“ → „Darstellung“ kannst du mit „Palette anlegen“ eigene Farben festlegen: eine Hauptfarbe und, wenn du magst, drei weitere.',
      'reciP leitet die übrigen Farben für hell und dunkel ab und hält Texte und Symbole lesbar.',
      'Eigene Paletten erscheinen auf beiden Handys. Welche Farben ein Handy benutzt, wählt jedes für sich.',
      'Unter „Darstellung“ stehen die Farbschemata enger, drei nebeneinander.',
    ],
  },
  {
    id: 'paket-50',
    date: '2026-12-22',
    title: 'Fotos zu den Schritten und große Schrift',
    items: [
      'Im Editor stehen die Knöpfe bei „Fotos zu den Schritten“ jetzt unter dem Text, damit er lesbar ist.',
      'Behoben: Mit großer Schrift ragten in der Rezeptliste, auf der Rezeptseite und am Ende des Kochmodus einzelne Texte über den Rand.',
      'Mit großer Schrift trennt der Titel auf der Rezeptseite lange Wörter mit Trennstrich.',
    ],
  },
  {
    id: 'paket-49',
    date: '2026-12-22',
    title: 'Große Schrift',
    items: [
      'Behoben: Mit großer Schrift liefen lange Wörter im Kochmodus und auf der Rezeptseite über den Rand.',
      'Behoben: Mit großer Schrift war das Feld für Notizen zu schmal.',
      'Mit großer Schrift zeigt die Rezeptliste bis zu drei Zeilen vom Titel und trennt lange Wörter mit Trennstrich.',
    ],
  },
  {
    id: 'paket-47',
    date: '2026-12-22',
    title: 'Neue Farbschemata',
    items: [
      'Unter „Einstellungen“ → „Darstellung“ gibt es vier weitere Farbschemata: Fjord, Leinen, Veilchen und Mandarine, jeweils hell und dunkel.',
      'Behoben: Bei sehr großer Schrift ragten die Namen der Farbschemata aus ihren Karten.',
    ],
  },
  {
    id: 'paket-46',
    date: '2026-12-22',
    title: 'Änderungen in der App',
    items: [
      'Nach einem Update zeigt reciP einmal, was sich geändert hat.',
      'Ganz unten auf „Einstellungen“ führt ein Tipp auf den App-Stand zu allen früheren Änderungen.',
    ],
  },
  {
    id: 'paket-45',
    date: '2026-12-22',
    title: 'Wochenplan',
    items: [
      'In der Leiste unten steht nach „Rezepte“ der neue Eintrag „Plan“: Montag bis Sonntag mit Frühstück, Mittagessen und Abendessen.',
      'Mit dem Plus trägst du ein Rezept oder einen Text wie „Reste“ ein. Auf der Rezeptseite geht das unter „Weitere Aktionen“ mit „In den Wochenplan“.',
      'Ein Tipp auf einen Eintrag ändert die Portionen, verschiebt oder löscht ihn; Löschen lässt sich rückgängig machen.',
      '„Woche auf die Einkaufsliste“ setzt die Zutaten der Woche ab heute auf die Einkaufsliste.',
    ],
  },
  {
    id: 'paket-43',
    date: '2026-12-22',
    title: 'Startseite, Eier, KI-Chat',
    items: [
      'Die Suche auf der Startseite ist ein Symbol oben rechts. Das Feld erscheint, wenn du es antippst.',
      'Unter der Kopfzeile stehen Reiter für die Gerichtarten mit Anzahl. Der gewählte gilt auch bei Zufall und Reste.',
      'Auf der Einkaufsliste zählen „1 Ei“ und „3 Stk. Eier“ zusammen.',
      'Beim Import aus dem KI-Chat steht „Aus Zwischenablage einfügen“ über dem Feld.',
    ],
  },
  {
    id: 'paket-40',
    date: '2026-12-22',
    title: 'Einkaufsliste: Platz beim Abhaken, Weg ins Rezept',
    items: [
      'Ein abgehakter Eintrag bleibt an seinem Platz, bis drei Sekunden lang nichts angetippt wurde. Dann gehen alle Abgehakten zusammen nach „Erledigt“.',
      'Neue Einträge stehen oben in ihrer Gruppe, Zutaten eines Rezepts in dessen Reihenfolge.',
      'Langes Drücken auf einen Eintrag zeigt, aus welchem Rezept er kommt. Ein Tipp darauf öffnet das Rezept.',
    ],
  },
  {
    id: 'paket-41',
    date: '2026-12-22',
    title: 'Angaben ergänzen',
    items: [
      'Unter „Mehr“ steht die Karte „Angaben ergänzen“ mit der Zahl der Rezepte, bei denen etwas fehlt: Ernährung, Landesküche, Gerichtart, Foto, eine nicht zugeordnete Zutat oder eine geratene Menge.',
      'Ernährung, Küche und Gerichtart setzt du dort direkt. Für Foto, Zutaten und Mengen öffnet sich der Editor an der passenden Stelle.',
      '„Fehlt nichts“ hakt eine Angabe für ein Rezept ab.',
      'Die Karten auf „Mehr“ sind etwas flacher, damit alles ohne Scrollen passt.',
    ],
  },
  {
    id: 'paket-42',
    date: '2026-12-22',
    title: 'Zahlen im Kochmodus',
    items: [
      'Behoben: Eine Zahl hinter Wörtern wie „Variante“, „Teig“ oder „Blech“ gilt im Kochmodus nicht mehr als Menge der nächsten Zutat.',
      '„Variante 1“ bleibt beim Ändern der Portionen stehen.',
    ],
  },
  {
    id: 'paket-33-38-39',
    date: '2026-12-22',
    title: 'Zurück-Geste, App-Stand, Rezept-Kacheln',
    items: [
      'Mit einem angefangenen Import oder ungespeicherten Änderungen im Editor fragt reciP bei der Zurück-Geste, ob du verwerfen willst, solange die Seite noch zu sehen ist.',
      'Ohne Entwurf führt eine Zurück-Geste direkt zurück.',
      'Ganz unten auf „Einstellungen“ steht der App-Stand, dahinter „Update wartet“, wenn ein Update bereitliegt. Die Prüfzeile zur Balkenfarbe ist wieder weg.',
      'Behoben: Uhr, Blatt und Stern in den Kacheln „Zeit“, „Ernährung“ und „Bewertung“ werden auf schmalen Handys nicht mehr zusammengedrückt.',
    ],
  },
  {
    id: 'paket-37',
    date: '2026-12-22',
    title: 'Einkaufen als',
    items: [
      'Zitronensaft und Zitronenschale stehen auf der Einkaufsliste als Zitronen, Eigelb und Eiweiß als Eier. Darunter steht klein, wofür.',
      'Wird Schale gebraucht, steht eine Bio-Zitrone auf der Liste.',
      'Im Zutatenkatalog stellst du das unter „Einkaufen als“ um.',
    ],
  },
  {
    id: 'paket-31',
    date: '2026-12-22',
    title: 'Schriftgröße des Handys',
    items: [
      'In Chrome auf Android übernimmt reciP die Schriftgröße des Handys, bis 200 %. Vorher blieb die Schrift immer gleich groß.',
      'Bei großer Schrift brechen Kopfzeilen, Kacheln und Knöpfe in die nächste Zeile um.',
      'Auf dem iPhone ändert sich nichts.',
    ],
  },
  {
    id: 'paket-34',
    date: '2026-12-22',
    title: 'Salz im Schritt, Zeiten im KI-Chat, Filter Gerichtart',
    items: [
      'Nennt ein Schritt Salz, Pfeffer, Öl oder Wasser und fehlt es in der Zutatenliste, steht es im Kochmodus unter „Dafür brauchst du“.',
      'Der Text zum Kopieren unter „Aus KI-Chat einfügen“ verlangt immer Arbeits-, Koch- und Gesamtzeit.',
      'Neuer Filter „Gerichtart“, auch bei Zufall und Reste.',
    ],
  },
  {
    id: 'paket-32',
    date: '2026-12-22',
    title: 'Screenshots aus Instagram und TikTok',
    items: [
      'Beim Screenshot-Import werden Hashtags, Datum, „Für dich“, Namen und Kommentare ignoriert.',
      'Überschriften wie „Zubereitung:“ und Zutatengruppen wie „Für die süße Sauce:“ werden erkannt.',
    ],
  },
  {
    id: 'paket-28',
    date: '2026-12-20',
    title: 'Einkaufsliste nach Läden',
    items: [
      'Auf der Einkaufsliste stehen Reiter: „Alle“, je Laden einer und „Ohne Laden“. Mit „+“ legst du Läden an, benennst sie um, sortierst oder löschst sie.',
      'Was du in einem Laden-Reiter eintippst, kommt in diesen Laden. Im Blatt „Eintrag bearbeiten“ wählst du den Laden.',
    ],
  },
  {
    id: 'paket-27',
    date: '2026-12-20',
    title: 'Einkaufsliste bearbeiten',
    items: [
      'Langes Drücken auf einen Eintrag öffnet „Eintrag bearbeiten“ mit Menge, Einheit, Name und „Löschen“.',
      'Die Menge steht vorn, etwa „500 g Mehl“ oder „4 große Kartoffeln“.',
    ],
  },
  {
    id: 'paket-29',
    date: '2026-12-20',
    title: 'Foto einfügen auf dem iPhone',
    items: [
      'Behoben: „Einfügen“ im Editor und auf den Import-Seiten findet Bilder aus der Zwischenablage jetzt auch auf dem iPhone.',
      'Klappt es nicht, steht darunter der Grund und ein Feld, in das du lange drückst und „Einfügen“ wählst.',
    ],
  },
  {
    id: 'paket-26',
    date: '2026-12-20',
    title: 'Texterkennung abbrechen',
    items: ['Behoben: „Abbrechen“ wirkt sofort, auch während die Texterkennung noch lädt.'],
  },
  {
    id: 'paket-25',
    date: '2026-12-20',
    title: 'Kleine Korrekturen',
    items: [
      'Behoben: Ein Rezept mit nur einem Schritt, der mit „1.“ beginnt, behält ihn beim Speichern.',
      'Behoben: Eine neue Erkennung im Screenshot-Import ohne Titel übernimmt nicht mehr den Titel der vorigen.',
      'Behoben: Screenshots in der Import-Warteschlange erkennen ein schon vorhandenes Rezept am Titel.',
      'Der Knopf „Rezept auf Deutsch übersetzen“ ist weg.',
    ],
  },
];

export const changelog = {
  title: 'Neu in reciP',
  intro: 'Was sich an reciP geändert hat, das Neueste zuerst.',
  sheetTitle: 'Neu in reciP',
  all: 'Alle Änderungen',
  /** aria-label of the app version line on "Einstellungen". */
  versionLink: '{line}. Zeigt, was neu in reciP ist',
  entries: changelogEntries,
};
