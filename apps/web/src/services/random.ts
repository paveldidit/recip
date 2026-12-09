import { useMemo } from 'react';
import { pickRandom, type FilterContext, type RecipeView } from '@recip/shared';
import { applyFilters } from '../domain/filters';
import { setLocal } from '../data/kv';
import { useFilterContext, useFilterState } from './filter-state';
import { useRecipeViews } from './recipes';
import { useLocalSetting } from './settings';
import { createStore } from './store';

/**
 * All recipes + the subset matching the shared filter state (the same filters
 * as the recipe list). `undefined` while loading.
 */
export function useFilteredViews(): { all: RecipeView[]; filtered: RecipeView[]; ctx: FilterContext } | undefined {
  const views = useRecipeViews();
  const ctx = useFilterContext();
  const { filters } = useFilterState();
  return useMemo(() => {
    if (!views || !ctx) return undefined;
    return { all: views, filtered: applyFilters(views, filters, ctx), ctx };
  }, [views, ctx, filters]);
}

/** Last pick – survives navigating to the recipe and back. */
const randomStore = createStore<{ recipeId?: string }>({});

export function useRandomPickId(): string | undefined {
  return randomStore.use().recipeId;
}

export function clearRandomPick(): void {
  randomStore.set({});
}

/** Picks a new recipe from `pool` (never the previous one if there is a choice). */
export function rollRandom(pool: RecipeView[], preferLongNotCooked: boolean): RecipeView | undefined {
  const items = pool.map((view) => ({
    id: view.recipe.id,
    view,
    ...(view.lastCookedAt ? { lastCookedAt: view.lastCookedAt } : {}),
  }));
  const prev = randomStore.get().recipeId;
  const picked = pickRandom(items, { preferLongNotCooked, ...(prev ? { excludeId: prev } : {}) });
  if (picked) randomStore.set({ recipeId: picked.id });
  return picked?.view;
}

export function usePreferLongNotCooked(): boolean {
  return useLocalSetting('randomPreferLongNotCooked') ?? false;
}

export function setPreferLongNotCooked(value: boolean): Promise<void> {
  return setLocal('randomPreferLongNotCooked', value);
}
