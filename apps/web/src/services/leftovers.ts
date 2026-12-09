import { useMemo } from 'react';
import { rankLeftovers, splitShoppingInput, type IngredientCatalog, type LeftoverResult, type RecipeView } from '@recip/shared';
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
      ...(ing.amount !== undefined && ing.amountMax !== undefined ? { amountMax: ing.amountMax } : {}),
      ...(ing.unit ? { unit: ing.unit } : {}),
    });
  }
  if (entries.length) await addToShopping(entries);
  return new Set(entries.map((e) => e.ingredientId)).size;
}

/**
 * Typed leftovers, possibly a list ("reis, hähnchen und eier", U11). Each part: catalog match,
 * then typo match ("zwibel"), then the best autocomplete hit. `firstSuggestion` is used
 * for a single part (what the user sees highlighted).
 */
export function resolveLeftoverInput(
  raw: string,
  catalog: IngredientCatalog,
  firstSuggestion?: string,
): { found: string[]; unknown: string[] } {
  const parts = splitShoppingInput(raw);
  const found: string[] = [];
  const unknown: string[] = [];
  for (const part of parts) {
    const id =
      catalog.match(part)?.ingredient.id ??
      catalog.closest(part)?.id ??
      (parts.length === 1 ? firstSuggestion : catalog.search(part, 1)[0]?.id);
    if (id && !found.includes(id)) found.push(id);
    else if (!id) unknown.push(part);
  }
  return { found, unknown };
}
