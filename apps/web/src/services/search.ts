import MiniSearch, { type Query } from 'minisearch';
import { foldText, normalizeTags, type Ingredient, type Recipe } from '@recip/shared';
import { useMemo } from 'react';
import { useCatalog } from './catalog';

interface SearchDoc {
  id: string;
  title: string;
  ingredients: string;
  /** Catalog names + synonyms (de and en) of the linked ingredients, decision 83. */
  synonyms: string;
  tags: string;
}

export interface RecipeSearchIndex {
  search: MiniSearch<SearchDoc>;
  /** All folded terms, for word parts ("suppe" → "kuerbissuppe"). */
  vocabulary: string[];
}

type Lookup = (id: string) => Ingredient | undefined;

function toDoc(r: Recipe, lookup?: Lookup): SearchDoc {
  const synonyms = new Set<string>();
  for (const i of r.ingredients) {
    const ing = i.ingredientId ? lookup?.(i.ingredientId) : undefined;
    if (!ing) continue;
    synonyms.add(ing.name);
    for (const s of ing.synonyms) synonyms.add(s);
  }
  return {
    id: r.id,
    title: r.title,
    ingredients: r.ingredients.map((i) => `${i.name ?? ''} ${i.raw}`).join(' '),
    synonyms: [...synonyms].join(' '),
    // original and unified spelling, so "nut free" and "Ohne Nüsse" both find the recipe
    tags: [...r.tags, ...normalizeTags(r.tags)].join(' '),
  };
}

const tokenize = MiniSearch.getDefault('tokenize') as (text: string) => string[];

/** Folds umlauts/case so that "Spaetzle", "spätzle" and "SPÄTZLE" are the same term. */
const processTerm = (term: string) => foldText(term) || null;

/** Shortest query term that is also looked for inside longer words. */
const WORD_PART_MIN = 3;
/** At most this many longer words per query term (keeps typing fast). */
const WORD_PART_LIMIT = 40;

export function buildSearchIndex(recipes: Recipe[], lookup?: Lookup): RecipeSearchIndex {
  const search = new MiniSearch<SearchDoc>({
    fields: ['title', 'ingredients', 'synonyms', 'tags'],
    idField: 'id',
    tokenize,
    processTerm,
    searchOptions: { prefix: true, fuzzy: 0.2, boost: { title: 3, tags: 1.5, synonyms: 0.7 } },
  });
  const docs = recipes.map((r) => toDoc(r, lookup));
  search.addAll(docs);
  const vocabulary = new Set<string>();
  for (const d of docs) {
    for (const text of [d.title, d.ingredients, d.tags]) {
      for (const token of tokenize(text)) {
        const term = processTerm(token);
        if (term && term.length > WORD_PART_MIN) vocabulary.add(term);
      }
    }
  }
  return { search, vocabulary: [...vocabulary] };
}

/**
 * Longer words that contain the term in the middle or at the end (prefixes are found by
 * MiniSearch itself). 3-letter terms only count at the end ("eis" → "reis", not "weiss").
 */
function wordParts(index: RecipeSearchIndex, term: string): string[] {
  if (term.length < WORD_PART_MIN) return [];
  const out: string[] = [];
  for (const word of index.vocabulary) {
    if (word.length <= term.length || word.startsWith(term)) continue;
    const pos = word.indexOf(term, 1);
    if (pos < 0) continue;
    if (term.length === WORD_PART_MIN && pos + term.length !== word.length) continue;
    out.push(word);
    if (out.length >= WORD_PART_LIMIT) break;
  }
  return out;
}

/**
 * Recipe ids matching the text, best first. `all`: every word must match (default),
 * otherwise one is enough. Empty text → undefined (= no restriction).
 */
export function searchRecipeIds(index: RecipeSearchIndex, text: string, mode: 'all' | 'any' = 'all'): string[] | undefined {
  const terms = tokenize(text)
    .map((t) => processTerm(t))
    .filter((t): t is string => !!t);
  if (terms.length === 0) return undefined;
  const queries: Query[] = terms.map((term) => {
    const parts = wordParts(index, term);
    return parts.length ? { combineWith: 'OR', queries: [term, { combineWith: 'OR', queries: parts, fuzzy: false }] } : term;
  });
  const hits = index.search.search({ combineWith: mode === 'all' ? 'AND' : 'OR', queries });
  return hits.map((h) => String(h.id));
}

let cache: { key: string; lookup: Lookup | undefined; index: RecipeSearchIndex } | undefined;

/** Index per recipe set; only rebuilt when a recipe or the catalog changed. */
export function getSearchIndex(recipes: Recipe[], lookup?: Lookup): RecipeSearchIndex {
  const key = recipes.map((r) => `${r.id}@${r.updatedAt}`).join('|');
  if (cache?.key !== key || cache.lookup !== lookup) cache = { key, lookup, index: buildSearchIndex(recipes, lookup) };
  return cache.index;
}

export function useSearchIndex(recipes: Recipe[] | undefined): RecipeSearchIndex | undefined {
  const catalog = useCatalog();
  const lookup = useMemo<Lookup | undefined>(() => (catalog ? (id) => catalog.get(id) : undefined), [catalog]);
  return useMemo(() => (recipes ? getSearchIndex(recipes, lookup) : undefined), [recipes, lookup]);
}
