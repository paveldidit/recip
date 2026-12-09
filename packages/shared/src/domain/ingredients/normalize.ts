/**
 * Base forms of adjectives / preparation words that are removed before matching an ingredient
 * name against the catalog. German inflections (-e, -er, -es, -en, -em) are generated below.
 */
const ADJECTIVE_BASES = [
  'frisch', 'klein', 'groß', 'gross', 'mittelgroß', 'mittelgross', 'riesig', 'gehackt', 'gewürfelt', 'gewuerfelt', 'gerieben',
  'getrocknet', 'reif', 'tiefgekühlt', 'tiefgefroren', 'gefroren', 'gekocht', 'geschält', 'geschaelt', 'entkernt', 'abgetropft',
  'abgespült', 'aufgetaut', 'gemahlen', 'geschnitten', 'gehobelt', 'zerkleinert', 'zerdrückt', 'gepresst', 'zimmerwarm',
  'weich', 'geschmolzen', 'gesalzen', 'ungesalzen', 'ganz', 'roh', 'jung', 'fein', 'grob', 'bio',
];

/** Words removed before matching against the catalog (de + en adjectives, preparations, quantity leftovers). */
export const STOP_WORDS: Set<string> = new Set<string>([
  // German, plain forms
  'tk', 'in', 'scheiben', 'würfeln', 'wuerfeln', 'etwas', 'ca', 'ca.', 'circa', 'etwa', 'ungefähr', 'evtl', 'evtl.', 'eventuell', 'nach', 'belieben',
  'geschmack', 'bedarf', 'n.b.', 'zum', 'zur', 'für', 'fuer', 'den', 'die', 'das', 'der', 'dem', 'von', 'und', 'oder', 'ein', 'eine', 'einen',
  'einem', 'einer', 'halbe', 'halber', 'halbes', 'stück', 'stueck', 'stücke', 'stuecke', 'extra', 'nativ', 'natives', 'native', 'sehr', 'gut', 'optional',
  'dose', 'dosen', 'glas', 'packung', 'päckchen', 'zum', 'braten', 'garnieren', 'bestreuen', 'servieren', 'dekorieren', 'backen', 'kochen',
  // English
  'fresh', 'small', 'large', 'medium', 'big', 'chopped', 'diced', 'minced', 'sliced', 'grated', 'dried', 'ripe', 'finely', 'roughly', 'coarsely',
  'frozen', 'cooked', 'peeled', 'of', 'the', 'a', 'an', 'to', 'taste', 'optional', 'or', 'and', 'organic', 'boneless', 'skinless', 'drained',
  'rinsed', 'crushed', 'shredded', 'torn', 'toasted', 'roasted', 'packed', 'heaping', 'heaped', 'level', 'virgin', 'good', 'quality', 'lean',
  'ground', 'raw', 'young', 'softened', 'melted', 'salted', 'unsalted', 'pitted', 'seedless', 'thawed', 'about', 'approx', 'approximately',
  'some', 'few', 'little', 'bit', 'pinch', 'handful', 'bunch', 'for', 'serving', 'garnish', 'frying', 'with', 'plus',
]);
for (const base of ADJECTIVE_BASES) {
  STOP_WORDS.add(base);
  for (const end of ['e', 'er', 'es', 'en', 'em']) STOP_WORDS.add(base + end);
}

/** Quantity/unit leftovers that stay behind when an amount was parsed imperfectly ("g Mehl"). */
const QUANTITY_LEFTOVERS = new Set(['g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l', 'el', 'tl', 'stk', 'pck', 'x', 'oz', 'lb', 'lbs', 'cup', 'cups', 'tbsp', 'tsp']);

/** Lower-case, unify umlauts/ß and punctuation. "Frische Äpfel," → "frische aepfel" */
export function foldText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Like {@link foldText} but also maps umlauts to their base letter (ä → a): for typo-tolerant search. */
export function foldLoose(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_FOLDED = new Set([...STOP_WORDS].map(foldText));

/** Folded name without parentheses, digits, quantity leftovers and stop words. */
export function normalizeIngredientName(name: string): string {
  const folded = foldText(name.replace(/\([^)]*\)/g, ' '));
  return folded
    .split(' ')
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w && !STOP_FOLDED.has(w) && !/^\d+([.,]\d+)?$/.test(w) && !QUANTITY_LEFTOVERS.has(w))
    .join(' ')
    .trim();
}

/**
 * Small singularisation heuristic for de + en plural forms (operates on folded text,
 * i.e. umlauts are written ae/oe/ue). Returns the word itself first, then candidates.
 */
export function singularCandidates(word: string): string[] {
  const out = new Set<string>([word]);
  const rules: [RegExp, string][] = [
    [/ies$/, 'y'],
    [/ies$/, 'i'],
    [/oes$/, 'o'],
    [/ves$/, 'f'],
    [/ses$/, 's'],
    [/nen$/, 'n'],
    [/en$/, ''],
    [/en$/, 'e'],
    [/es$/, ''],
    [/s$/, ''],
    [/n$/, ''],
    [/e$/, ''],
    [/er$/, ''],
  ];
  const stems = new Set<string>([word]);
  for (const [re, rep] of rules) if (re.test(word)) stems.add(word.replace(re, rep));
  for (const s of stems) {
    out.add(s);
    // umlaut plurals: aepfel → apfel, nuesse → nusse → nuss
    if (/(ae|oe|ue)/.test(s)) {
      const plain = s.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
      out.add(plain);
      if (plain.endsWith('sse')) out.add(plain.slice(0, -1));
      if (plain.endsWith('e')) out.add(plain.slice(0, -1));
    }
  }
  return [...out].filter((w) => w.length > 1);
}
