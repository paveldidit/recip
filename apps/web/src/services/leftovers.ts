import { useMemo } from 'react';
import { rankLeftovers, type LeftoverResult, type RecipeView } from '@recip/shared';
import { getCatalog } from './catalog';
import { addToShopping, type NewShoppingEntry } from './shopping';
import { useFilteredViews } from './random';

export interface LeftoverMatch extends LeftoverResult {
  view: RecipeView;
}

/**
 * Ranks the (filtered) recipes for the entered ingredients.
 * Pantry later: pass the pantry's ingredient ids as `available` to `rankLeftovers`
 * (see its doc comment) – this hook is the single place to do that.
 */
export function useLeftoverMatches(mustUse: string[]): { matches: LeftoverMatch[]; hasRecipes: boolean } | undefined {
  const data = useFilteredViews();
  return useMemo(() => {
    if (!data) return undefined;
    const byId = new Map(data.filtered.map((v) => [v.recipe.id, v] as const));
    const ranked = rankLeftovers(
      data.filtered.map((v) => v.recipe),
      { mustUse },
      data.ctx.ingredient,
    );
    return {
      hasRecipes: data.all.length > 0,
      matches: ranked.map((r) => ({ ...r, view: byId.get(r.recipe.id)! })),
    };
  }, [data, mustUse]);
}

/** Puts the recipe's missing ingredients (base servings) on the shopping list. Returns the count. */
export async function addMissingToShopping(match: Pick<LeftoverResult, 'recipe' | 'missing'>): Promise<number> {
  const catalog = await getCatalog();
  const missing = new Set(match.missing);
  const entries: NewShoppingEntry[] = [];
  for (const ing of match.recipe.ingredients) {
    if (!ing.ingredientId || !missing.has(ing.ingredientId)) continue;
    entries.push({
      text: catalog.get(ing.ingredientId)?.name ?? ing.name ?? ing.raw,
      ingredientId: ing.ingredientId,
      recipeId: match.recipe.id,
      ...(ing.amount !== undefined ? { amount: ing.amount } : {}),
      ...(ing.unit ? { unit: ing.unit } : {}),
    });
  }
  if (entries.length) await addToShopping(entries);
  return new Set(entries.map((e) => e.ingredientId)).size;
}
