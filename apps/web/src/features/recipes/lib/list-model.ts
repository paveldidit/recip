import type { FilterContext, FilterState, RecipeView } from '@recip/shared';
import { applyFilters } from '../../../domain/filters';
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

/**
 * Search → filter → sort for the recipe list. Pure, so it can be measured
 * with generated data. With a search query the relevance order wins.
 */
export function queryRecipes({ views, filters, ctx, query, index, sortId }: ListQuery): RecipeView[] {
  const filtered = applyFilters(views, filters, ctx);
  const ids = index ? searchRecipeIds(index, query) : undefined;
  if (ids) {
    const byId = new Map(filtered.map((v) => [v.recipe.id, v]));
    return ids.map((id) => byId.get(id)).filter((v): v is RecipeView => !!v);
  }
  const sort = sorts.get(sortId) ?? sorts.list()[0];
  return sort ? [...filtered].sort(sort.compare) : filtered;
}
