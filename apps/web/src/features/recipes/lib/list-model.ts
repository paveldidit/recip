import type { FilterContext, FilterState, RecipeView } from '@recip/shared';
import { applyFilters } from '../../../domain/filters';
import { parseSearchQuery, type SearchKeyword } from '../../../domain/filters/keywords';
import { sorts } from '../../../domain/sorts';
import { searchRecipeIds, type RecipeSearchIndex } from '../../../services/search';

export interface ListQuery {
  views: RecipeView[];
  filters: FilterState;
  ctx: FilterContext;
  query: string;
  index: RecipeSearchIndex | undefined;
  sortId: string;
}

export interface ListResult {
  views: RecipeView[];
  /** Search words that were used as filters ("vegan", "schnell", a cuisine). */
  keywords: SearchKeyword[];
  /** No recipe matched all words: these match some of them ("Ähnliche Rezepte", decision 82). */
  similar: boolean;
}

/**
 * Search → filter → sort for the recipe list. Pure, so it can be measured
 * with generated data. With a search query the relevance order wins.
 */
export function queryRecipes({ views, filters, ctx, query, index, sortId }: ListQuery): ListResult {
  const { text, keywords } = parseSearchQuery(query, ctx);
  const filtered = applyFilters(views, filters, ctx);
  const withKeywords = keywords.length ? filtered.filter((v) => keywords.every((k) => k.test(v))) : filtered;
  const ids = index ? searchRecipeIds(index, text) : undefined;
  if (!index || !ids) {
    const sort = sorts.get(sortId) ?? sorts.list()[0];
    return { views: sort ? [...withKeywords].sort(sort.compare) : withKeywords, keywords, similar: false };
  }
  const pick = (from: RecipeView[], hitIds: string[] | undefined) => {
    const byId = new Map(from.map((v) => [v.recipe.id, v]));
    return (hitIds ?? []).map((id) => byId.get(id)).filter((v): v is RecipeView => !!v);
  };
  const exact = pick(withKeywords, ids);
  if (exact.length) return { views: exact, keywords, similar: false };
  // Nothing with every word: some of the words, then the words without the filter words.
  let similar = pick(withKeywords, searchRecipeIds(index, text, 'any'));
  if (!similar.length && keywords.length) similar = pick(filtered, ids);
  return { views: similar, keywords, similar: similar.length > 0 };
}
