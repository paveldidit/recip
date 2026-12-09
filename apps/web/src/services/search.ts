import MiniSearch from 'minisearch';
import { foldText, normalizeTags, type Recipe } from '@recip/shared';
import { useMemo } from 'react';

interface SearchDoc {
  id: string;
  title: string;
  ingredients: string;
  tags: string;
}

export type RecipeSearchIndex = MiniSearch<SearchDoc>;

function toDoc(r: Recipe): SearchDoc {
  return {
    id: r.id,
    title: r.title,
    ingredients: r.ingredients.map((i) => `${i.name ?? ''} ${i.raw}`).join(' '),
    // original and unified spelling, so "nut free" and "Ohne Nüsse" both find the recipe
    tags: [...r.tags, ...normalizeTags(r.tags)].join(' '),
  };
}

/** Folds umlauts/case so that "Spaetzle", "spätzle" and "SPÄTZLE" are the same term. */
const processTerm = (term: string) => foldText(term) || null;

export function buildSearchIndex(recipes: Recipe[]): RecipeSearchIndex {
  const index = new MiniSearch<SearchDoc>({
    fields: ['title', 'ingredients', 'tags'],
    idField: 'id',
    processTerm,
    searchOptions: { prefix: true, fuzzy: 0.2, boost: { title: 3, tags: 1.5 } },
  });
  index.addAll(recipes.map(toDoc));
  return index;
}

/** Recipe ids matching the query, best first. Empty query → undefined (= no restriction). */
export function searchRecipeIds(index: RecipeSearchIndex, query: string): string[] | undefined {
  const q = query.trim();
  if (!q) return undefined;
  let hits = index.search(q, { combineWith: 'AND' });
  if (hits.length === 0) hits = index.search(q, { combineWith: 'OR' });
  return hits.map((h) => String(h.id));
}

let cache: { key: string; index: RecipeSearchIndex } | undefined;

/** Index per recipe set; only rebuilt when a recipe was added/changed/removed. */
export function getSearchIndex(recipes: Recipe[]): RecipeSearchIndex {
  const key = recipes.map((r) => `${r.id}@${r.updatedAt}`).join('|');
  if (cache?.key !== key) cache = { key, index: buildSearchIndex(recipes) };
  return cache.index;
}

export function useSearchIndex(recipes: Recipe[] | undefined): RecipeSearchIndex | undefined {
  return useMemo(() => (recipes ? getSearchIndex(recipes) : undefined), [recipes]);
}
