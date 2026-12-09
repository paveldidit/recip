import type { Ingredient } from '../../models/ingredient';
import type { Recipe } from '../../models/recipe';

export interface LeftoverInput {
  /** Ingredient ids that must be used up ("muss weg"). */
  mustUse: string[];
  /** Ingredient ids that are available anyway (later: pantry). Not counted as missing. */
  available?: string[];
}

export interface LeftoverResult {
  recipe: Recipe;
  used: string[];
  missing: string[];
  /** Required ingredients without a catalog match (cannot be judged; count as slightly missing). */
  unmatched: number;
  /** Share of mustUse ingredients used (0..1). */
  coverage: number;
  score: number;
}

/**
 * Ranks recipes for "Was muss weg?". Primary: how many mustUse ingredients
 * are used (coverage, weight 100); secondary: few missing (weight 3 each;
 * staples, optional ingredients and `available` ones don't count; unmatched
 * required lines count half). Recipes using none of the ingredients are dropped.
 *
 * Extending with a pantry ("haben wir da"): pass the pantry's ingredient ids as
 * `input.available`. They are never reported as missing and therefore never
 * penalised, while `mustUse` still drives the ranking. Nothing else changes.
 */
export function rankLeftovers(
  recipes: Recipe[],
  input: LeftoverInput,
  lookup: (id: string) => Ingredient | undefined,
): LeftoverResult[] {
  const must = new Set(input.mustUse);
  const avail = new Set([...(input.available ?? []), ...input.mustUse]);
  const out: LeftoverResult[] = [];
  for (const recipe of recipes) {
    const ids = [...new Set(recipe.ingredients.map((i) => i.ingredientId).filter((x): x is string => !!x))];
    const used = ids.filter((id) => must.has(id));
    if (used.length === 0) continue;
    const missing = recipe.ingredients
      .filter((i) => !i.optional && i.ingredientId && !avail.has(i.ingredientId) && !lookup(i.ingredientId)?.isStaple)
      .map((i) => i.ingredientId!)
      .filter((id, idx, arr) => arr.indexOf(id) === idx);
    const unmatched = recipe.ingredients.filter((i) => !i.optional && !i.ingredientId).length;
    const coverage = used.length / Math.max(1, must.size);
    const score = coverage * 100 - (missing.length + unmatched * 0.5) * 3;
    out.push({ recipe, used, missing, unmatched, coverage, score });
  }
  return out.sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title, 'de'));
}
