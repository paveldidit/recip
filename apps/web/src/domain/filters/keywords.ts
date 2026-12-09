import { foldText, normalizeTags, type FilterContext, type RecipeView } from '@recip/shared';
import { t } from '../../i18n';

/**
 * Search words that act like a filter (decision 82): "vegan pasta" = diet filter vegan + text "pasta".
 * A recipe also counts when it carries the matching tag ("Schnell" without a time).
 */
export interface SearchKeyword {
  id: string;
  label: string;
  test(view: RecipeView): boolean;
}

export interface ParsedQuery {
  /** The words that are searched as text. */
  text: string;
  keywords: SearchKeyword[];
}

/** "Schnell" as a search word means at most this many minutes. */
export const QUICK_MAX_MIN = 30;

const hasTag = (v: RecipeView, labels: string[]) => normalizeTags(v.recipe.tags).some((tag) => labels.includes(tag));
const time = (v: RecipeView) => v.recipe.totalTimeMin ?? v.recipe.prepTimeMin;

interface FixedKeyword extends SearchKeyword {
  words: string[];
}

const fixed: FixedKeyword[] = [
  {
    id: 'vegan',
    label: t.diet.vegan,
    words: ['vegan', 'vegane', 'veganes', 'veganer', 'veganen', 'pflanzlich'],
    test: (v) => (!v.recipe.dietUnsure && v.recipe.diet === 'vegan') || hasTag(v, ['Vegan']),
  },
  {
    id: 'vegetarian',
    label: t.diet.vegetarian,
    words: ['vegetarisch', 'vegetarische', 'vegetarisches', 'vegetarischer', 'vegetarischen', 'vegetarian', 'veggie', 'fleischlos'],
    test: (v) =>
      (!v.recipe.dietUnsure && (v.recipe.diet === 'vegan' || v.recipe.diet === 'vegetarian')) || hasTag(v, ['Vegan', 'Vegetarisch']),
  },
  {
    id: 'quick',
    label: t.filters.quickKeyword,
    words: ['schnell', 'schnelle', 'schnelles', 'schneller', 'schnellen', 'quick', 'fast'],
    test: (v) => (time(v) ?? Infinity) <= QUICK_MAX_MIN || hasTag(v, ['Schnell', 'Schnell & einfach']),
  },
];

/** "italienisch", "italienische", "italian" → cuisine italian. */
function cuisineFor(word: string, ctx: FilterContext): SearchKeyword | undefined {
  for (const c of ctx.cuisines) {
    const label = foldText(c.label);
    const byLabel = label.length >= 4 && word.startsWith(label) && word.length - label.length <= 2;
    if (byLabel || word === foldText(c.id)) {
      return { id: `cuisine:${c.id}`, label: c.label, test: (v) => v.recipe.cuisine === c.id };
    }
  }
  return undefined;
}

/** Splits the search text into filter words and the rest. */
export function parseSearchQuery(query: string, ctx: FilterContext): ParsedQuery {
  const rest: string[] = [];
  const keywords = new Map<string, SearchKeyword>();
  for (const raw of query.trim().split(/\s+/)) {
    if (!raw) continue;
    const word = foldText(raw);
    const kw = fixed.find((k) => k.words.includes(word)) ?? cuisineFor(word, ctx);
    if (kw) keywords.set(kw.id, kw);
    else rest.push(raw);
  }
  return { text: rest.join(' '), keywords: [...keywords.values()] };
}
