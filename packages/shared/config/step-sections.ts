/**
 * Words in the heading of an ingredient section that do not name what is made there (F65, decision 279): "Für den
 * Teig" is about "Teig". A heading made only of such words ("Außerdem") gives no hint. Compared as folded text.
 */
export const sectionFillerWords: string[] = [
  'fuer', 'den', 'die', 'das', 'der', 'zum', 'zur', 'for', 'the', 'to', 'ausserdem', 'sonstiges', 'weiteres', 'weitere', 'zutaten', 'extra', 'extras',
  'other', 'ingredients', 'optional',
];

/** A heading ends here: "Soße mit Pilzen" is about "Soße". */
export const sectionPhraseStarts: string[] = ['mit', 'aus', 'nach', 'with', 'from'];

/** Different spellings of the same section, also at the end of compounds ("Tomatensoße" and "Tomatensauce"). */
export const sectionSpellings: [RegExp, string][] = [[/sossen?$/, 'sauce']];
