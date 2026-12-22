import { useEffect, useState } from 'react';
import {
  germanIngredientName,
  toDateKey,
  shoppingFromPlan,
  uuid,
  type MealPlanEntry,
  type MealSlot,
  type Recipe,
} from '@recip/shared';
import { repos } from '../repositories';
import { nowStamp } from '../data/device';
import { getLocal } from '../data/kv';
import { getCatalog } from './catalog';
import { useLive } from './live';
import { addToShopping } from './shopping';

/**
 * Meal plan (feedback no. 9, decisions 264–266). One record per planned dish, so both phones can
 * plan at the same time. Records are always copied with spread, unknown fields stay.
 */

/** Today as `YYYY-MM-DD`; updated when the app comes back to the front (it may have been open overnight). */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey(new Date()));
  useEffect(() => {
    const update = () => setToday(toDateKey(new Date()));
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, []);
  return today;
}

/** Entries between two days (inclusive, `YYYY-MM-DD`). */
export function useMealPlan(from: string, to: string): MealPlanEntry[] | undefined {
  return useLive(async () => (await repos.mealPlan.all()).filter((e) => e.date >= from && e.date <= to), [from, to]);
}

/** Recipes by id for the plan (deleted ones are missing, inbox drafts included). */
export function usePlanRecipes(): Map<string, Recipe> | undefined {
  return useLive(async () => new Map((await repos.recipes.all()).map((r) => [r.id, r] as const)), []);
}

export interface NewPlanEntry {
  date: string;
  slot: MealSlot;
  recipeId?: string;
  text?: string;
  servings?: number;
}

/** Adds one dish at the end of its meal. */
export async function addPlanEntry(input: NewPlanEntry): Promise<MealPlanEntry> {
  const text = input.text?.trim();
  return repos.mealPlan.put({
    id: uuid(),
    date: input.date,
    slot: input.slot,
    order: Date.now(),
    ...(input.recipeId ? { recipeId: input.recipeId } : text ? { text } : {}),
    ...(input.recipeId && input.servings ? { servings: input.servings } : {}),
  } as MealPlanEntry);
}

/** Servings of one entry. */
export async function setPlanServings(id: string, servings: number): Promise<void> {
  await repos.mealPlan.patch(id, { servings });
}

/** Moves an entry to another day or meal; it goes to the end of that meal, next to what is there. */
export async function movePlanEntry(id: string, date: string, slot: MealSlot): Promise<void> {
  await repos.mealPlan.patch(id, { date, slot, order: Date.now() });
}

export async function removePlanEntry(id: string): Promise<void> {
  await repos.mealPlan.removeMany([id]);
}

/** Undo for `removePlanEntry`. */
export async function restorePlanEntry(id: string): Promise<void> {
  await repos.mealPlan.restoreMany([id]);
}

/**
 * Puts the ingredients of the chosen entries on the shopping list (decision 266), scaled to each
 * entry's servings, and marks the entries so the sheet shows "Schon auf der Einkaufsliste" next
 * time. Staples (salt, oil …) are left out when `skipStaples`. Returns the number of lines added.
 */
export async function addPlanToShopping(entryIds: string[], opts: { skipStaples: boolean }): Promise<number> {
  const [entries, catalog, german] = await Promise.all([repos.mealPlan.getMany(entryIds), getCatalog(), getLocal('germanIngredients')]);
  const recipes = new Map((await repos.recipes.getMany(entries.flatMap((e) => (e.recipeId ? [e.recipeId] : [])))).map((r) => [r.id, r] as const));
  const lines = shoppingFromPlan(entries, recipes, {
    name: (ing, recipe) =>
      (german !== false && recipe.language !== 'de' ? germanIngredientName(ing, catalog) : undefined) || ing.name?.trim() || ing.raw.trim(),
    skip: opts.skipStaples ? (ing) => !!(ing.ingredientId && catalog.get(ing.ingredientId)?.isStaple) : undefined,
  });
  if (lines.length) await addToShopping(lines);
  const at = nowStamp();
  await repos.mealPlan.putMany(entries.filter((e) => e.recipeId && recipes.has(e.recipeId)).map((e) => ({ ...e, shoppingAddedAt: at })));
  return lines.length;
}
