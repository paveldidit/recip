/**
 * Water and salt that a step uses as a tool, not as a measured ingredient (F20, decision 212):
 * "Kartoffeln in Salzwasser kochen", "Wasser aufsetzen", "bring salted water to a boil". In such a step
 * "Dafür brauchst du" shows only the name, without the amount from the ingredient list. Rinsing water
 * ("unter fließendem Wasser waschen") is left out of the step completely.
 *
 * Patterns are matched case-insensitively against the step text as shown. A step that names an amount next to
 * the ingredient ("100 ml Wasser angießen") always keeps that amount.
 */

export type UtilityKind = 'water' | 'salt';

/** How an ingredient of the list is recognised as water or salt: catalog id or (folded) name. */
export const utilityIngredients: Record<UtilityKind, { ids: string[]; names: string[] }> = {
  water: { ids: ['water'], names: ['wasser', 'leitungswasser', 'water', 'tap water'] },
  salt: { ids: ['salt', 'sea-salt'], names: ['salz', 'meersalz', 'kochsalz', 'jodsalz', 'salt', 'sea salt', 'kosher salt'] },
};

export interface UtilityPhrase {
  pattern: RegExp;
  /** What the phrase uses as a tool. `salt` is added on top when the matched text contains "salz"/"salt". */
  uses: UtilityKind[];
}

/** Not preceded / followed by a letter (works with umlauts, unlike \b). */
const S = String.raw`(?<!\p{L})`;
const E = String.raw`(?!\p{L})`;
/** German adjectives before "Wasser": "reichlich kochendem leicht gesalzenem". */
const DE_ADJ = String.raw`(?:(?:reichlich|viel|genug|ausreichend|leicht|kräftig|gut|stark|sprudelnd|kochend|siedend|heiß|heiss|gesalzen|kalt|warm|lauwarm|frisch)(?:e[mnrs]?)?\s+)`;
const DE_HOT = String.raw`(?:kochend|siedend|sprudelnd|gesalzen)`;
const DE_COOK = String.raw`(?:kochen|garen|gar\s+kochen|weich\s+kochen|vorkochen|ankochen|blanchieren|köcheln|sieden|pochieren|ziehen\s+lassen)`;
const EN_POT = String.raw`(?:(?:a|the)\s+(?:large\s+|big\s+|medium\s+)?(?:pot|saucepan|pan)\s+of\s+)?(?:(?:plenty|lots)\s+of\s+)?`;

const re = (src: string) => new RegExp(src, 'giu');

export const utilityPhrases: UtilityPhrase[] = [
  // "Salzwasser", "Nudelwasser", "Kochwasser", "Pastawasser" (also "des Nudelwassers")
  { pattern: re(String.raw`${S}(?:salz|nudel|pasta|spaghetti|koch)wasser[ns]?${E}`), uses: ['water'] },
  // "gesalzenes Wasser"
  { pattern: re(String.raw`${S}(?:leicht\s+|gut\s+|kräftig\s+)?gesalzen(?:e[mnrs]?)?\s+wasser${E}`), uses: ['water'] },
  // "in kochendem (Salz)wasser", "im sprudelnd kochenden Wasser"
  { pattern: re(String.raw`${S}(?:in|im)\s+${DE_ADJ}{0,2}${DE_HOT}(?:e[mnrs]?)?\s+${DE_ADJ}{0,2}wasser${E}`), uses: ['water'] },
  // "in (reichlich) Wasser kochen / garen / blanchieren"
  { pattern: re(String.raw`${S}(?:in|im)\s+${DE_ADJ}{0,3}wasser${E}(?=[^.;!?]*${S}${DE_COOK}${E})`), uses: ['water'] },
  // "Wasser aufsetzen", "Wasser in einem großen Topf zum Kochen bringen"
  { pattern: re(String.raw`${S}wasser${E}(?=(?:\s+[^\s.;!?]+){0,5}?\s+(?:aufsetzen|zum\s+(?:kochen|sieden)\s+bringen)${E})`), uses: ['water'] },
  // "salted water", "pasta water", "cooking water"
  { pattern: re(String.raw`${S}(?:(?:lightly|well|generously|heavily)\s+)?(?:salted|salty|pasta|cooking)\s+water${E}`), uses: ['water'] },
  // "in boiling (salted) water", "in a large pot of simmering water"
  { pattern: re(String.raw`${S}in\s+${EN_POT}(?:(?:lightly|well|generously|heavily|rapidly)\s+)?(?:(?:boiling|simmering|salted)\s+(?:and\s+)?){1,3}water${E}`), uses: ['water'] },
  // "bring (a large pot of) (salted) water to a boil"
  { pattern: re(String.raw`${S}bring\s+${EN_POT}(?:(?:lightly|well|generously)\s+)?(?:salted\s+)?water\s+to\s+(?:a\s+)?(?:rolling\s+|gentle\s+)?(?:boil|simmer)${E}`), uses: ['water'] },
];

/** Water for rinsing, washing or chilling: not an ingredient of the step at all. */
export const rinsePhrases: RegExp[] = [
  // "unter fließendem (kaltem) Wasser"
  re(String.raw`${S}unter\s+(?:(?:fließend|fliessend|kalt|lauwarm|warm|klar)(?:e[mnrs]?)?\s+){1,3}wasser${E}`),
  // "mit (kaltem) Wasser abspülen / abschrecken / waschen", "in Eiswasser abschrecken"
  re(String.raw`${S}(?:mit|in|im)\s+(?:(?:kalt|klar|lauwarm|warm|viel|reichlich|frisch|eiskalt|fließend|fliessend)(?:e[mnrs]?)?\s+){0,2}(?:eis)?wasser${E}(?=(?:\s+[^\s.;!?]+){0,3}?\s+(?:ab|aus|durch|nach)?(?:spülen|waschen|schrecken|brausen)${E})`),
  // "under (cold) running water"
  re(String.raw`${S}under\s+(?:(?:cold|cool|warm|running|tap)\s+){1,3}water${E}`),
  // "rinse … with/in cold water", "refresh in iced water"
  re(String.raw`${S}(?:rinse|rinsed|wash|washed|refresh|refreshed|plunge|plunged)${E}[^.;!?]*?${S}(?:with|in|under)\s+(?:(?:cold|cool|ice|iced|fresh|clean|running)\s+)*water${E}`),
];
