import type { FilterContext, FilterState, RecipeView } from '@recip/shared';
import { MEAL_TYPE_FILTER, applyFilters, filters as filterRegistry } from '../../../domain/filters';
import { parseSearchQuery, type SearchKeyword } from '../../../domain/filters/keywords';
import { t } from '../../../i18n';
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

/** Tab "Alle" on the start page (decision 261). The other tabs are the options of the filter "Gerichtart". */
export const ALL_MEAL_TYPES_TAB = 'all';

export interface MealTypeTab {
  id: string;
  name: string;
  count: number;
}

export interface TabbedListResult extends ListResult {
  tabs: MealTypeTab[];
  /** Usually one tab; several when "Zufall" or "Reste" set more than one meal type. */
  activeTabs: string[];
}

/**
 * `queryRecipes` with the filter "Gerichtart" as tabs: search and the other filters run once,
 * then the open tab picks from that, so the counts always match the lists behind the tabs.
 */
export function queryRecipesByTab(q: ListQuery): TabbedListResult {
  const { [MEAL_TYPE_FILTER]: chosen, ...others } = q.filters;
  const base = queryRecipes({ ...q, filters: others });
  const inTab = (value: string[]) => applyFilters(base.views, { [MEAL_TYPE_FILTER]: value }, q.ctx);
  const options = filterRegistry.get(MEAL_TYPE_FILTER)?.options?.(q.ctx) ?? [];
  const selected = Array.isArray(chosen) ? (chosen as string[]) : [];
  return {
    ...base,
    views: inTab(selected),
    tabs: [
      { id: ALL_MEAL_TYPES_TAB, name: t.filters.all, count: base.views.length },
      ...options.map((o) => ({ id: o.value, name: o.label, count: inTab([o.value]).length })),
    ],
    activeTabs: selected.length ? selected : [ALL_MEAL_TYPES_TAB],
  };
}
