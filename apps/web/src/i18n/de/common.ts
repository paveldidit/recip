export const common = {
  save: 'Speichern',
  cancel: 'Abbrechen',
  delete: 'Löschen',
  edit: 'Bearbeiten',
  back: 'Zurück',
  close: 'Schließen',
  confirm: 'Bestätigen',
  retry: 'Erneut versuchen',
  undo: 'Rückgängig',
  add: 'Hinzufügen',
  done: 'Fertig',
  next: 'Weiter',
  previous: 'Zurück',
  search: 'Suchen',
  loading: 'Lädt …',
  yes: 'Ja',
  no: 'Nein',
  optional: 'optional',
  minutesShort: '{n} Min.',
  hoursShort: '{h} Std. {m} Min.',
  servings: { one: '{n} Portion', many: '{n} Portionen' },
  updateAvailable: 'Neue Version verfügbar',
  updateReload: 'Neu laden',
  offlineReady: 'reciP ist jetzt offline verfügbar.',
  errorGeneric: 'Da ist etwas schiefgelaufen.',
  notFound: 'Diese Seite gibt es nicht.',
  toHome: 'Zur Startseite',
};

export const nav = {
  recipes: 'Rezepte',
  random: 'Zufall',
  leftovers: 'Reste',
  shopping: 'Einkauf',
  more: 'Mehr',
  collections: 'Sammlungen',
  inbox: 'Import-Posteingang',
  import: 'Rezept importieren',
  settings: 'Einstellungen',
  trash: 'Zuletzt gelöscht',
  mainNavigation: 'Hauptnavigation',
};

export const diet = {
  vegan: 'Vegan',
  vegetarian: 'Vegetarisch',
  pescatarian: 'Pescetarisch',
  meat: 'Fleisch',
  unsure: 'Ernährung prüfen',
  unsureShort: 'Prüfen',
};

export const temperature = { hot: 'Warm', cold: 'Kalt' };

export const sync = {
  synced: 'Synchronisiert',
  syncing: 'Synchronisiere …',
  offlinePending: { one: 'Offline · {n} Änderung ausstehend', many: 'Offline · {n} Änderungen ausstehend' },
  pending: { one: '{n} Änderung ausstehend', many: '{n} Änderungen ausstehend' },
  disabled: 'Nur auf diesem Gerät',
  error: 'Sync-Fehler',
  errors: {
    unauthorized: 'Der Zugangsschlüssel (Token) ist abgelaufen oder ungültig. Bitte in den Einstellungen erneuern.',
    'not-found': 'Das Daten-Repository wurde nicht gefunden. Stimmt der Name?',
    'rate-limited': 'GitHub bremst gerade (zu viele Anfragen). Es geht gleich automatisch weiter.',
    offline: 'Keine Internetverbindung. Änderungen werden später übertragen.',
    'remote-newer-schema': 'Die Daten wurden mit einer neueren App-Version gespeichert. Bitte App aktualisieren (neu laden).',
    unknown: 'Unbekannter Fehler beim Synchronisieren.',
  },
  renewTokenHelp: 'Anleitung: Token erneuern',
};
