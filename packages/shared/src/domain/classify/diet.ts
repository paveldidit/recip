import type { Diet } from '../../models/base';
import { DIET_ORDER } from '../../models/base';
import type { Ingredient } from '../../models/ingredient';
import type { RecipeIngredient } from '../../models/recipe';

/** Strictest diet among the given ones ("meat" beats "vegetarian" ...). Empty → vegan. */
export function strictestDiet(diets: Diet[]): Diet {
  let idx = 0;
  for (const d of diets) idx = Math.max(idx, DIET_ORDER.indexOf(d));
  return DIET_ORDER[idx]!;
}

/** Derives the recipe diet from its matched ingredients (optional ones are ignored, decision 80). */
export function deriveDiet(
  ingredients: RecipeIngredient[],
  lookup: (id: string) => Ingredient | undefined,
): Diet {
  return deriveDietInfo(ingredients, lookup).diet;
}

export interface DietInfo {
  diet: Diet;
  /** Names of required ingredients the catalog does not know. */
  unknown: string[];
  /**
   * true when unknown ingredients could change the result: the known ones say vegan,
   * vegetarian or pescatarian, but an unknown one might be meat ("Ernährung prüfen", decision 81).
   */
  unsure: boolean;
}

/**
 * Like `deriveDiet`, but also reports unknown ingredients. `match` is used for lines
 * without catalog id (e.g. after a synonym was learned later).
 */
export function deriveDietInfo(
  ingredients: RecipeIngredient[],
  lookup: (id: string) => Ingredient | undefined,
  match?: (name: string) => Ingredient | undefined,
): DietInfo {
  const diets: Diet[] = [];
  const unknown: string[] = [];
  for (const i of ingredients) {
    if (i.optional) continue;
    const name = (i.name ?? i.raw).trim();
    const ing = (i.ingredientId ? lookup(i.ingredientId) : undefined) ?? (name && match ? match(name) : undefined);
    if (ing) diets.push(ing.diet);
    else if (name) unknown.push(name);
  }
  const diet = strictestDiet(diets);
  return { diet, unknown, unsure: unknown.length > 0 && diet !== 'meat' };
}
