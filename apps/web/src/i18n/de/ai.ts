/** Texts for the optional AI features (only visible when the worker has an AI key). */
export const ai = {
  badge: 'KI',
  working: 'Die KI arbeitet …',
  hint: 'KI-Ergebnisse können Fehler enthalten – bitte kurz prüfen.',
  errors: {
    'not-configured': 'Die KI ist im Import-Dienst nicht eingerichtet.',
    network: 'Keine Verbindung. Die KI braucht Internet.',
    unauthorized: 'Der Import-Dienst hat den Schlüssel abgelehnt. Bitte in den Einstellungen prüfen.',
    'rate-limited': 'Zu viele KI-Anfragen in kurzer Zeit. Bitte eine Minute warten.',
    'no-recipe-found': 'Die KI hat auf den Bildern kein Rezept gefunden.',
    refused: 'Die KI hat diese Anfrage abgelehnt.',
    failed: 'Die KI-Anfrage hat nicht geklappt. Bitte später noch einmal versuchen.',
  } as Record<string, string>,

  // screenshot import
  fromImages: 'Mit KI erkennen',
  fromImagesHint: 'Die Screenshots werden an die KI geschickt und dort gelesen – meist genauer als die Erkennung auf dem Gerät.',
  fromImagesDone: 'Rezept erkannt – bitte prüfen.',

  // review / edit
  fixImport: 'Mit KI aufräumen',
  fixImportHint: 'Korrigiert Erkennungsfehler, trennt Zeilen und entfernt Werbung. Es wird nichts gespeichert, bis du übernimmst.',
  fixImportDone: 'Rezept aufgeräumt.',
  undo: 'Rückgängig',

  // leftovers
  leftoverIdeas: 'Rezeptideen von der KI',
  leftoverIdeasHint: 'Die KI denkt sich drei Rezepte mit euren Zutaten aus.',
  leftoverIdeasTitle: 'Ideen der KI',
  leftoverIdeasEmpty: 'Die KI hatte diesmal keine Idee.',
  leftoverSave: 'In den Eingang',
  leftoverSaved: '„{title}“ liegt jetzt im Eingang.',
  leftoverOpen: 'Prüfen',
  ingredientsCount: { one: '{n} Zutat', many: '{n} Zutaten' },

  // substitutions
  substitute: 'Ersatz finden',
  substituteTitle: 'Ersatz für {name}',
  substituteEmpty: 'Keine Vorschläge gefunden.',
};
