/** Page "Angaben ergänzen" under "Mehr" (F57, decision 258). */
export const gaps = {
  title: 'Angaben ergänzen',
  subtitle: 'Rezepte, bei denen noch etwas fehlt',
  badge: { one: 'Bei {n} Rezept fehlt etwas', many: 'Bei {n} Rezepten fehlt etwas' },
  filterLabel: 'Fehlende Angabe',
  all: 'Alle',
  /** Chips at the top, with the number of recipes. */
  filter: {
    diet: 'Ernährung',
    cuisine: 'Landesküche',
    mealType: 'Gerichtart',
    image: 'Foto',
    ingredients: 'Zutaten',
    amount: 'Menge',
  } as Record<string, string>,
  filterCount: '{label} ({n})',
  /** One chip per open gap in a row. */
  chip: {
    diet: 'Ernährung prüfen',
    cuisine: 'Küche fehlt',
    mealType: 'Gerichtart fehlt',
    image: 'Foto fehlt',
    ingredients: 'Zutaten zuordnen',
    amount: 'Menge geraten',
  } as Record<string, string>,
  open: '{title} öffnen',
  emptyTitle: 'Alle Rezepte sind vollständig.',
  emptyFilter: 'Bei keinem Rezept fehlt das noch.',
  done: 'Vollständig',
  /** Sheets */
  dietTitle: 'Ernährung',
  dietUnknown: 'Unbekannt sind: {names}.',
  dietHint: 'Deine Auswahl gilt für das Rezept, wie im Editor.',
  cuisineTitle: 'Landesküche',
  mealTypeTitle: 'Gerichtart',
  mealTypeDone: 'Fertig',
  editorTitle: {
    image: 'Foto',
    ingredients: 'Zutaten',
    amount: 'Menge',
  } as Record<string, string>,
  editorText: {
    image: 'Das Rezept hat kein Foto.',
    ingredients: 'Mindestens eine Zutat ist keiner Zutat aus dem Katalog zugeordnet: {names}.',
    amount: 'Bei mindestens einer Zutat wurde die Menge beim Import geraten: {names}.',
  } as Record<string, string>,
  amountKeepsMark: '„Fehlt nichts“ nimmt das Rezept nur aus dieser Liste, die Markierung „Menge geraten“ im Rezept bleibt.',
  openEditor: 'Im Editor öffnen',
  nothingMissing: 'Fehlt nichts',
  saved: '{label} gespeichert.',
  dismissed: '„{label}“ abgehakt.',
  saveFailed: 'Konnte nicht gespeichert werden.',
};
