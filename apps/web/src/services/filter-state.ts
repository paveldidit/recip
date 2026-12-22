import type { FilterContext, FilterState } from '@recip/shared';
import { useMemo } from 'react';
import { createStore } from './store';
import { useCatalog } from './catalog';
import { cuisineOptions, useCuisines } from './settings';
import { repos } from '../repositories';
import { useLive } from './live';

/**
 * Filter state shared by recipe list, random pick and leftovers
 * ("Überrasch mich" respects the currently set filters).
 */
export const filterStore = createStore<{ filters: FilterState; query: string }>({ filters: {}, query: '' }, 'recip-filters');

export function useFilterState() {
  return filterStore.use();
}

export function setFilter(id: string, value: unknown) {
  filterStore.set((s) => ({ ...s, filters: { ...s.filters, [id]: value } }));
}

export function resetFilters() {
  filterStore.set((s) => ({ ...s, filters: {} }));
}

/** Resets all filters except one (the start page shows "Gerichtart" as tabs, decision 259). */
export function resetFiltersExcept(id: string) {
  filterStore.set((s) => ({ ...s, filters: s.filters[id] === undefined ? {} : { [id]: s.filters[id] } }));
}

export function setQuery(query: string) {
  filterStore.set((s) => ({ ...s, query }));
}

/** Context needed by filter predicates/options. */
export function useFilterContext(): FilterContext | undefined {
  const catalog = useCatalog();
  const cuisines = useCuisines();
  const collections = useLive(() => repos.collections.all(), []);
  return useMemo(() => {
    if (!catalog || !cuisines || !collections) return undefined;
    return {
      cuisines: cuisineOptions(cuisines),
      collections: collections.map((c) => ({ id: c.id, label: c.name })),
      ingredient: (id: string) => catalog.get(id),
      now: new Date(),
    };
  }, [catalog, cuisines, collections]);
}
