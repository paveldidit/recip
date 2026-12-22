import { gapCounts, gapRows, withGapDismissed, type Diet, type GapContext, type Recipe, type RecipeGapRow } from '@recip/shared';
import { repos } from '../repositories';
import { getCatalog } from './catalog';
import { useLive } from './live';
import { dietInfoOf } from './recipes';
import { getCuisines } from './settings';

/** One row on "Angaben ergänzen" (decision 258); `unknown` = ingredients that make the diet unsure. */
export interface GapRow extends RecipeGapRow {
  unknown: string[];
}

export interface GapList {
  rows: GapRow[];
  counts: Map<string, number>;
}

async function gapContext(): Promise<GapContext> {
  return { cuisineIds: new Set((await getCuisines()).map((c) => c.id)) };
}

export async function getGapList(): Promise<GapList> {
  const [recipes, ctx, catalog] = await Promise.all([repos.recipes.all(), gapContext(), getCatalog()]);
  const rows = gapRows(recipes, ctx).map((row) => ({
    ...row,
    unknown: row.gaps.includes('diet') ? dietInfoOf(row.recipe.ingredients, catalog).unknown : [],
  }));
  return { rows, counts: gapCounts(rows) };
}

export function useGapList(): GapList | undefined {
  return useLive(() => getGapList(), []);
}

/** Badge of "Angaben ergänzen" under "Mehr": recipes with at least one open gap. */
export function useGapCount(): number | undefined {
  return useLive(async () => gapRows(await repos.recipes.all(), await gapContext()).length, []);
}

/** Undoes a change made by `changeRecipe` (only the changed fields go back, the rest stays). */
export type Undo = () => Promise<void>;

/**
 * Writes some fields of a recipe through the repository (spread, unknown fields stay, createdAt stays,
 * so "Zuletzt hinzugefügt" does not move). Returns an undo that puts the old values back.
 */
async function changeRecipe(id: string, changes: Partial<Recipe>): Promise<Undo | undefined> {
  const prev = await repos.recipes.get(id);
  if (!prev) return undefined;
  await repos.recipes.put({ ...prev, ...changes });
  const before = Object.fromEntries(Object.keys(changes).map((k) => [k, prev[k as keyof Recipe]])) as Partial<Recipe>;
  return async () => {
    const cur = await repos.recipes.get(id);
    if (cur) await repos.recipes.put({ ...cur, ...before });
  };
}

/** Diet chosen by hand: counts like a choice in the editor (dietManual). */
export function setRecipeDiet(id: string, diet: Diet): Promise<Undo | undefined> {
  return changeRecipe(id, { diet, dietManual: true, dietUnsure: undefined });
}

export function setRecipeCuisine(id: string, cuisine: string): Promise<Undo | undefined> {
  return changeRecipe(id, { cuisine });
}

export function setRecipeMealTypes(id: string, mealType: string[]): Promise<Undo | undefined> {
  return changeRecipe(id, { mealType });
}

/**
 * "Fehlt nichts": the gap no longer counts for this recipe. The recipe itself is not changed otherwise
 * (a guessed amount keeps its mark in the recipe, decision 258).
 */
export async function dismissGap(id: string, gap: string): Promise<Undo | undefined> {
  const prev = await repos.recipes.get(id);
  if (!prev) return undefined;
  return changeRecipe(id, { gapsDismissed: withGapDismissed(prev, gap) });
}
