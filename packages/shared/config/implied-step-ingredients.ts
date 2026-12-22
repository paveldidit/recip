/**
 * Basics a step may name although the ingredient list leaves them out (F48, decision 250): "Nüsse und Salz
 * dazugeben" with only "50 g Nüsse" in the list. "Dafür brauchst du" then shows "Salz" at the end, by name only, or
 * with the amount the step names ("2 EL Öl erhitzen"). Display only: the recipe, the ingredient list, the shopping
 * list, leftovers and diets stay as they are.
 *
 * A kind is not added when the list already has an ingredient of that kind (`covers`): then the step means that
 * one ("Öl erhitzen" with "3 EL Olivenöl" shows the olive oil). Lines that name two basics at once ("Salz und
 * Pfeffer") do not count as such an ingredient; a step that names only one of them gets only that one.
 *
 * `words` match whole words only (no compounds such as "Salzkartoffeln", "Pfefferminze", "Ölsardinen",
 * "Wasserbad"), case-insensitively, against the step text as shown. A negation right before ("ohne Salz") stops the
 * match (`negations`). Water and salt in cooking phrases ("in Salzwasser kochen") and rinsing water come from
 * `step-utility-phrases.ts` (decision 212).
 */

export type ImpliedKind = 'salt' | 'pepper' | 'oil' | 'water';

export interface ImpliedIngredient {
  kind: ImpliedKind;
  /** Name shown, by recipe language ("Zutaten auf Deutsch" shows `de`). */
  name: { de: string; en: string };
  /** The word in a step, e.g. "Salz", "salt". */
  words: RegExp;
  /** A list ingredient of this kind: catalog ids, or (without a catalog id) a word of its folded name. */
  covers: { ids: string[]; nameWords: RegExp };
}

/** Not preceded by a letter or hyphen ("Cayenne-Pfeffer"), not followed by a letter or hyphen ("Salz-Mischung"). */
const S = String.raw`(?<![\p{L}-])`;
const E = String.raw`(?![\p{L}-])`;
const re = (src: string) => new RegExp(src, 'giu');

/** English words before "pepper"/"oil" that make it a different food ("bell pepper", "sesame oil"). */
const EN_PEPPER_FOODS = String.raw`(?<!(?:bell|red|green|yellow|orange|sweet|hot|chili|chilli|chile|cayenne|jalapeño|jalapeno|banana|poblano|serrano|habanero|bonnet|piquillo|padron|shishito|lemon|szechuan|sichuan)\s+)`;
const EN_OIL_FOODS = String.raw`(?<!(?:olive|sesame|coconut|sunflower|canola|rapeseed|peanut|groundnut|avocado|truffle|chili|chilli|walnut|hazelnut|pumpkin|seed|grapeseed|corn|palm|fish|mustard|flaxseed|linseed|almond|garlic|herb|infused|rice\s+bran)\s+)`;

export const impliedIngredients: ImpliedIngredient[] = [
  {
    kind: 'salt',
    name: { de: 'Salz', en: 'salt' },
    words: re(String.raw`${S}(?:salz(?:es)?|salt)${E}`),
    covers: { ids: ['salt', 'sea-salt'], nameWords: /^(?:\p{L}*salz|salt)$/u },
  },
  {
    kind: 'pepper',
    name: { de: 'Pfeffer', en: 'pepper' },
    words: re(String.raw`${S}(?:pfeffers?|${EN_PEPPER_FOODS}pepper)${E}`),
    covers: { ids: ['pepper', 'peppercorns'], nameWords: /^(?:pfeffer|pfefferkorn|pfefferkoerner|pepper|peppercorns?)$/u },
  },
  {
    kind: 'oil',
    name: { de: 'Öl', en: 'oil' },
    words: re(String.raw`${S}(?:öls?|oels?|${EN_OIL_FOODS}oil)${E}`),
    covers: {
      ids: ['olive-oil', 'sunflower-oil', 'rapeseed-oil', 'coconut-oil', 'sesame-oil', 'peanut-oil', 'walnut-oil', 'oil-spray'],
      nameWords: /^(?:\p{L}*oel|oil)$/u,
    },
  },
  {
    kind: 'water',
    name: { de: 'Wasser', en: 'water' },
    words: re(String.raw`${S}(?:wassers?|water)${E}`),
    covers: { ids: ['water'], nameWords: /^(?:wasser|leitungswasser|water)$/u },
  },
];

/** "ohne Salz", "kein Öl", "ohne Salz und Pfeffer", "without salt": up to three words between. */
export const impliedNegation = /(?<!\p{L})(?:ohne|kein|keine|keinen|keinem|without|no)\s+(?:[\p{L}-]+\s+){0,3}$/iu;

/** Joins two basics in one list line: "Salz und Pfeffer", "Salz & Pfeffer", "salt and pepper". */
export const impliedJoiners = /\s*(?:\bund\b|\band\b|&|\+|\/|\bn\b|,)\s*/u;
