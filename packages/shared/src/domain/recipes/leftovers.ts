import type { Ingredient } from '../../models/ingredient';
import type { Recipe } from '../../models/recipe';
import { ingredientFamily } from '../../../config/ingredient-families';

export interface LeftoverInput {
  /** Ingredient ids that must be used up ("muss weg"). */
  mustUse: string[];
  /** Ingredient ids that are available anyway (later: pantry). Not counted as missing. */
  available?: string[];
}

export interface LeftoverResult {
  recipe: Recipe;
  /** Recipe ingredient ids that use up an entered one (may be a family member, e.g. Hähnchenbrust for Hähnchen). */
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
  // recipe ingredient id → the entered ingredients it uses up (families: "Hähnchen" covers "Hähnchenbrust")
  const coveredBy = new Map<string, string[]>();
  for (const m of new Set(input.mustUse)) {
    for (const id of ingredientFamily(m)) coveredBy.set(id, [...(coveredBy.get(id) ?? []), m]);
  }
  const avail = new Set([...(input.available ?? []), ...input.mustUse].flatMap((id) => ingredientFamily(id)));
  const mustSize = new Set(input.mustUse).size;
  const out: LeftoverResult[] = [];
  for (const recipe of recipes) {
    const ids = [...new Set(recipe.ingredients.map((i) => i.ingredientId).filter((x): x is string => !!x))];
    const used = ids.filter((id) => coveredBy.has(id));
    if (used.length === 0) continue;
    const covered = new Set(used.flatMap((id) => coveredBy.get(id)!));
    const missing = recipe.ingredients
      .filter((i) => !i.optional && i.ingredientId && !avail.has(i.ingredientId) && !lookup(i.ingredientId)?.isStaple)
      .map((i) => i.ingredientId!)
      .filter((id, idx, arr) => arr.indexOf(id) === idx);
    const unmatched = recipe.ingredients.filter((i) => !i.optional && !i.ingredientId).length;
    const coverage = covered.size / Math.max(1, mustSize);
    const score = coverage * 100 - (missing.length + unmatched * 0.5) * 3;
    out.push({ recipe, used, missing, unmatched, coverage, score });
  }
  return out.sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title, 'de'));
}
