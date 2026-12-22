/**
 * Words after which a number counts something and is no amount (F58, decision 259): "Für Variante 1 Kakaopulver
 * sieben" means the cocoa for variant 1, not one cocoa. Singular and plural forms, German and English; matched
 * case-insensitively, also at the end of compounds ("Teigvariante 1", "Backblech 2"). A colon or dash may follow
 * ("Variante 1: …"), and a series ("Variante 1 und 2", "Varianten 1–3") counts as well.
 *
 * Not a label when an article comes first ("in den Teig 2 Eier", "in die Schüssel 3 Eier"): there the number is an
 * amount again. A number with a unit ("Variante 1 25 g Kakaopulver") is always an amount.
 */
export const stepCounterWords: string[] = [
  'variante', 'varianten', 'version', 'versionen', 'teil', 'teile', 'teig', 'teige', 'teigstück', 'teigstücke',
  'portion', 'portionen', 'blech', 'bleche', 'form', 'formen', 'topf', 'töpfe', 'pfanne', 'pfannen', 'schüssel',
  'schüsseln', 'schicht', 'schichten', 'lage', 'lagen', 'runde', 'runden', 'durchgang', 'durchgänge', 'tag', 'tage',
  'rezept', 'rezepte', 'kapitel', 'abschnitt', 'abschnitte', 'bild', 'bilder', 'abb.', 'abb',
  'variation', 'variations', 'version', 'versions', 'part', 'parts', 'layer', 'layers', 'bowl', 'bowls', 'pan', 'pans',
  'tray', 'trays', 'batch', 'batches', 'day', 'days',
];

/** Articles that make a counter word an object ("in den Teig"), not a label ("Teig 2"). */
export const stepCounterArticles: string[] = [
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'eines', 'the', 'a', 'an',
];

/**
 * Capitalised words after which a number stays an amount even without a unit (F58, the general rule): "Zum Schluss
 * 2 Zwiebeln …". Lower-case, matched case-insensitively.
 */
export const stepAmountLeadWords: string[] = ['schluss', 'ende', 'anfang', 'beginn', 'abschluss'];
