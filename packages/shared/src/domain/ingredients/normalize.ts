/** Words removed before matching against the catalog (de + en adjectives/preparations). */
export const STOP_WORDS = new Set([
  'frisch', 'frische', 'frischer', 'frisches', 'frischen', 'klein', 'kleine', 'kleiner', 'kleines', 'kleinen',
  'groß', 'große', 'großer', 'großes', 'großen', 'gross', 'grosse', 'mittelgroß', 'mittelgroße', 'mittelgroßer',
  'gehackt', 'gehackte', 'gehackter', 'gewürfelt', 'gewürfelte', 'fein', 'feine', 'grob', 'grobe', 'gerieben', 'geriebener', 'geriebene',
  'getrocknet', 'getrocknete', 'getrockneter', 'reif', 'reife', 'reifer', 'tk', 'tiefgekühlt', 'gekocht', 'gekochte', 'gekochter',
  'geschält', 'geschälte', 'in', 'scheiben', 'würfeln', 'etwas', 'ca', 'ca.', 'evtl', 'evtl.', 'nach', 'belieben', 'n.b.', 'zum', 'zur', 'für', 'den', 'die', 'das', 'der', 'von', 'und', 'oder',
  'fresh', 'small', 'large', 'medium', 'big', 'chopped', 'diced', 'minced', 'sliced', 'grated', 'dried', 'ripe', 'finely', 'roughly', 'frozen', 'cooked', 'peeled', 'of', 'the', 'a', 'an', 'to', 'taste', 'optional', 'or', 'and',
]);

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

/** Normalises an ingredient name for catalog lookup (fold + remove stop words). */
export function normalizeIngredientName(name: string): string {
  const folded = foldText(name);
  const stops = new Set([...STOP_WORDS].map(foldText));
  return folded
    .split(' ')
    .filter((w) => w && !stops.has(w))
    .join(' ')
    .trim();
}

/** Very small singularisation heuristic for de + en plural forms. */
export function singularCandidates(word: string): string[] {
  const out = new Set<string>([word]);
  const rules: [RegExp, string][] = [
    [/ies$/, 'y'],
    [/oes$/, 'o'],
    [/ses$/, 's'],
    [/es$/, ''],
    [/s$/, ''],
    [/en$/, ''],
    [/en$/, 'e'],
    [/n$/, ''],
    [/e$/, ''],
    [/er$/, ''],
  ];
  for (const [re, rep] of rules) if (re.test(word)) out.add(word.replace(re, rep));
  return [...out].filter((w) => w.length > 1);
}
