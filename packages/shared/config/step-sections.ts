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

/**
 * A one-word heading ending in one of these names what the section makes, not an ingredient: "Nussmus-Creme" in a step
 * is the finished cream, not the nut butter (F71, decision 289). Compared as folded text, after {@link sectionSpellings}.
 */
export const sectionDishWords: string[] = ['creme', 'sauce', 'dressing', 'dip', 'teig'];
