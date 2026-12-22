/** Help page (U46). Each topic: title + paragraphs. Keep in step with the app when buttons change. */
export const help = {
  title: 'Hilfe',
  intro: 'Kurze Erklärungen zu allem, was man nicht sofort sieht. Tippe auf ein Thema.',
  topics: [
    {
      id: 'nav',
      title: 'Die Leiste unten',
      text: [
        'Rezepte: alle Rezepte mit Suche und Filtern.',
        'Plan: der Wochenplan mit Frühstück, Mittag- und Abendessen für jeden Tag.',
        'Zufall: schlägt ein Rezept vor, wenn du nicht weißt, was du kochen sollst.',
        'Reste: Tippe ein, was weg muss, zum Beispiel „Reis, Paprika“. reciP zeigt Rezepte, die dazu passen, und was noch fehlt.',
        'Einkauf: die Einkaufsliste.',
        'Mehr: oben die Zahl der Rezepte, Sammlungen und der importierten Rezepte, die noch zu prüfen sind; darunter Sammlungen, Import, „Neu importiert“, „Angaben ergänzen“, „Zuletzt gelöscht“, Einstellungen und diese Hilfe. Ganz unten steht, wann zuletzt gesichert wurde.',
      ],
    },
    {
      id: 'add',
      title: 'Rezepte hinzufügen',
      text: [
        'Auf der Startseite oben: „Importieren“ holt ein Rezept über einen Link oder aus Fotos und Screenshots. „Erstellen“ öffnet ein leeres Rezept zum Eintippen.',
        'Importierte Rezepte stehen zuerst unter „Neu importiert“. Dort prüfst du sie und übernimmst sie. Erst dann erscheinen sie bei den Rezepten. Die Startseite sagt dir, wenn dort etwas wartet.',
        'Bei Videos von TikTok oder Instagram steht das Rezept meist im Video oder in der Beschreibung. Mach dann Screenshots vom Rezept-Text.',
      ],
    },
    {
      id: 'chat',
      title: 'Rezepte aus ChatGPT, Gemini oder Claude',
      text: [
        'Unter Import → „Aus KI-Chat einfügen“ steht ein fester Prompt. Tippe auf „Prompt kopieren“ und schick ihn in dem Chat, in dem das Rezept entstanden ist.',
        'Der Chat antwortet mit einem Codeblock. Kopiere ihn, füge ihn in reciP unter „Antwort einfügen“ ein und tippe auf „Importieren“. Auf Android geht es auch über Teilen → reciP.',
        'Ein Link auf das Gespräch reicht nicht, reciP braucht den Text der Antwort.',
        'Bilder aus dem Chat übernimmt reciP nicht. Ein eigenes Foto kannst du auf derselben Seite hinzufügen. Das Rezept wird auf dem Handy gelesen, ohne Internet.',
      ],
    },
    {
      id: 'photos',
      title: 'Rezepte aus Fotos und Screenshots',
      text: [
        'reciP liest den Text auf den Bildern direkt auf dem Handy. Beim ersten Mal lädt die Texterkennung Daten aus dem Internet, danach geht es auch ohne.',
        'Danach ordnest du jede Zeile zu: Titel, Zutat, Schritt oder weglassen. Zeilen, bei denen reciP eine Menge raten musste, sind mit „Menge geraten“ markiert.',
        'Gewählte Bilder bleiben auf dem Handy, auch wenn du die App wechselst oder schließt. Öffnest du den Import wieder, sind sie noch da („Angefangener Import“). Nach 7 Tagen werden sie gelöscht.',
      ],
    },
    {
      id: 'edit',
      title: 'Rezepte bearbeiten',
      text: [
        'Auf der Rezeptseite unter dem Titel steht „Bearbeiten“.',
        'Fotos fürs Rezept und für einzelne Schritte kommen von der Kamera, aus der Galerie oder mit „Einfügen“ aus der Zwischenablage. Vor dem Speichern kannst du einen Ausschnitt wählen oder das ganze Bild nehmen. „Zuschneiden“ schneidet ein vorhandenes Foto neu zu.',
        'Im Editor stehen die Zutaten als Liste. Tippe auf eine Zutat, um Menge, Einheit, Name, Notiz oder die Zuordnung zu ändern oder sie zu löschen. Mit den Pfeilen verschiebst du sie, unten fügst du Zutaten und Überschriften hinzu.',
        '„Als Text bearbeiten“ zeigt alle Zutaten als Text, eine pro Zeile. Eine Zeile mit Doppelpunkt am Ende, etwa „Für den Teig:“, wird zur Überschrift für die Zeilen darunter. Das Handy merkt sich, welche Ansicht du zuletzt hattest.',
        'Kennt reciP eine Zutat nicht oder ordnet sie falsch zu, kannst du sie zuordnen. Dann landet sie auf der Einkaufsliste unter dem richtigen Namen und zählt bei der Ernährungsform mit. Die Zuordnung bleibt in diesem Rezept, solange du die Zeile nicht änderst.',
      ],
    },
    {
      id: 'cook',
      title: 'Kochen und Timer',
      text: [
        '„Jetzt kochen“ zeigt einen Schritt nach dem anderen in großer Schrift. Nach links wischen geht zum nächsten Schritt, nach rechts zum vorigen. Das Handy bleibt dabei an.',
        'Steht im Schritt eine Zeit, startet der Knopf darunter einen Timer. Timer laufen weiter, wenn du den Kochmodus verlässt. Oben erscheint dann eine Leiste mit der Restzeit.',
        'Ein abgelaufener Timer klingelt zwei Minuten lang alle paar Sekunden, bis du ihn ausblendest. Auf dem iPhone lässt du reciP dafür am besten offen.',
      ],
    },
    {
      id: 'shopping',
      title: 'Einkaufsliste',
      text: [
        'Zutaten aus einem Rezept kommen über den Knopf „Einkaufsliste“ neben „Jetzt kochen“ auf die Liste, die einer ganzen Woche über „Woche auf die Einkaufsliste“ im Wochenplan. Vorratszutaten wie Salz und Öl sind dort zuerst abgewählt.',
        'Antippen hakt einen Eintrag ab. Abgehakte bleiben an ihrem Platz, bis du drei Sekunden nichts antippst, und stehen dann gesammelt unten unter „Erledigt“. Ein Tipp auf „Erledigt“ zeigt sie, ein Tipp auf einen Eintrag dort holt ihn zurück.',
        'Lange drücken öffnet „Eintrag bearbeiten“: Dort lassen sich Menge, Einheit und Name ändern, und dort steht auch „Löschen“. Zum schnellen Löschen einen Eintrag nach links wischen und auf den Mülleimer tippen.',
        'Wer in mehreren Läden einkauft, legt mit dem Plus neben den Reitern Läden an. Jeder Laden bekommt oben einen Reiter, dazu kommen „Alle“ und „Ohne Laden“. Beim Öffnen der Liste stehen die Reiter mit den meisten offenen Einträgen vorn, beim Abhaken bleiben sie an ihrem Platz. Was du in einem Laden-Reiter eintippst, kommt in diesen Laden. Einträge aus Rezepten stehen unter „Ohne Laden“; lange drücken und im Blatt einen Laden wählen. Die Zuordnung gilt nur für diesen Eintrag, beim nächsten Mal kannst du einen anderen Laden nehmen.',
        '„Abgehakte entfernen“ und „Reiter leeren“ wirken auf den offenen Reiter, unter „Alle“ auf die ganze Liste. Wird ein Laden gelöscht, stehen seine Einträge danach unter „Ohne Laden“.',
        'Mit Sync sehen beide Handys dieselbe Liste. Ein Wolken-Symbol heißt: Dieser Eintrag ist noch nicht beim anderen Handy.',
      ],
    },
    {
      id: 'plan',
      title: 'Wochenplan',
      text: [
        'Unten auf „Plan“ tippen. Die Woche beginnt am Montag, heute ist umrandet. Mit den Pfeilen oben blätterst du zur vorigen oder nächsten Woche, „Diese Woche“ führt zurück.',
        'Das Plus neben Frühstück, Mittagessen oder Abendessen öffnet die Rezeptsuche. Ein Tipp auf ein Rezept trägt es ein. Für einen Eintrag ohne Rezept, etwa „Reste“ oder „Essen gehen“, den Text ins Suchfeld tippen und darunter „… ohne Rezept eintragen“ wählen. Eine Mahlzeit kann mehrere Einträge haben.',
        'Auf der Rezeptseite geht es auch umgekehrt: oben „Weitere Aktionen“ (die drei Punkte), dann „In den Wochenplan“. Dort wählst du Tag, Mahlzeit und Portionen.',
        'Ein Tipp auf einen Eintrag zeigt Portionen, „Rezept öffnen“, „Verschieben“ und „Löschen“. Nach dem Löschen steht kurz „Rückgängig“ da.',
        '„Woche auf die Einkaufsliste“ zeigt die geplanten Rezepte ab heute. Die Mengen richten sich nach den Portionen im Plan. Was schon auf der Liste war, trägt „Schon auf der Einkaufsliste“ und ist nicht angehakt, damit nichts doppelt kommt.',
        'Mit Sync sehen beide Handys denselben Plan.',
      ],
    },
    {
      id: 'select',
      title: 'Mehrere Rezepte auf einmal',
      text: [
        'In der Rezeptliste auf „Auswählen“ tippen oder ein Rezept lange drücken. Dann weitere Rezepte antippen.',
        'Unten erscheinen „Zu Sammlung hinzufügen“ und der rote Mülleimer zum Löschen.',
      ],
    },
    {
      id: 'gaps',
      title: 'Fehlende Angaben ergänzen',
      text: [
        'Unter Mehr → Angaben ergänzen stehen alle Rezepte, bei denen Ernährung, Landesküche, Gerichtart oder Foto fehlen, eine Zutat nicht zugeordnet ist oder eine Menge beim Import geraten wurde. Die Zahl auf der Karte sagt, wie viele Rezepte es sind.',
        'Oben wählst du, welche Angabe du abarbeiten willst. Ein Tipp auf einen Hinweis wie „Küche fehlt“ öffnet eine Auswahl, die sofort speichert. Foto, Zutaten und Menge ergänzt du im Editor, „Im Editor öffnen“ springt an die richtige Stelle.',
        '„Fehlt nichts“ nimmt die Angabe für dieses Rezept aus der Liste, auch auf dem anderen Handy. Nach jeder Änderung steht unten „Rückgängig“. Rezepte unter „Neu importiert“ stehen erst nach dem Übernehmen in der Liste.',
      ],
    },
    {
      id: 'undo',
      title: 'Gelöscht, was nun?',
      text: [
        'Nach dem Löschen steht unten einige Sekunden lang „Rückgängig“.',
        'Gelöschte Rezepte liegen 30 Tage unter Mehr → Zuletzt gelöscht und lassen sich dort zurückholen.',
      ],
    },
    {
      id: 'sync',
      title: 'Zwei Handys',
      text: [
        'Mit Sync sehen beide Handys dieselben Rezepte, Bewertungen und dieselbe Einkaufsliste. Die Daten liegen in einem privaten Speicher bei GitHub.',
        'Eingerichtet wird der Sync einmal auf dem ersten Handy, Schritt für Schritt in der Anleitung SETUP.md. Das zweite Handy verbindet sich per QR-Code: auf dem ersten Handy Mehr → Einstellungen → Zweites Gerät verbinden.',
        'Die Plakette oben auf der Einkaufsliste zeigt, ob alles übertragen ist; unter „Mehr“ steht oben rechts, wann zuletzt synchronisiert wurde. Ein Tipp darauf erklärt einen Fehler.',
        'Profilbilder (Mehr → Einstellungen → Profil) bleiben auf dem Handy, auf dem sie gewählt wurden. Jedes Handy kann eigene Bilder für beide Personen haben.',
        'Eigene Farbpaletten (Mehr → Einstellungen → Darstellung) erscheinen auf beiden Handys. Welche Farben ein Handy benutzt, wählt jedes für sich. Löschst du eine Palette, behält ein Handy, das sie gerade benutzt, die Farben, bis dort ein anderes Schema gewählt wird.',
      ],
    },
    {
      id: 'backup',
      title: 'Daten sichern',
      text: [
        'Ohne Sync liegen die Rezepte nur auf diesem Handy. Unter Mehr → Einstellungen → Daten sichern speichert „Daten exportieren“ alles in eine Datei. Bilder sind darin nicht enthalten, auch keine Profilbilder.',
        'Mit „Datei importieren“ kommt eine Sicherung zurück. Was neuer ist, wird dabei nicht überschrieben.',
      ],
    },
    {
      id: 'install',
      title: 'reciP als App auf dem Home-Bildschirm',
      text: [
        'Als App auf dem Home-Bildschirm startet reciP ohne Adresszeile, und Safari löscht die Daten nicht nach einigen Wochen ohne Nutzung.',
        'iPhone (Safari): Unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“ und „Hinzufügen“.',
        'Android (Chrome): Oben rechts auf ⋮ tippen, dann „Zum Startbildschirm hinzufügen“ oder „App installieren“.',
      ],
    },
    {
      id: 'changelog',
      title: 'Was neu ist',
      text: [
        'Nach einem Update zeigt reciP auf der Startseite einmal das Blatt „Neu in reciP“ mit den Änderungen. Nach „Schließen“ kommt es erst beim nächsten Update wieder.',
        'Alle früheren Änderungen stehen unter Mehr → Einstellungen: ganz unten auf den App-Stand tippen.',
      ],
    },
  ],
};
