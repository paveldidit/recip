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

/** Derives the recipe diet from its matched ingredients (optional ones are ignored). */
export function deriveDiet(
  ingredients: RecipeIngredient[],
  lookup: (id: string) => Ingredient | undefined,
): Diet {
  return strictestDiet(
    ingredients
      .filter((i) => !i.optional && i.ingredientId)
      .map((i) => lookup(i.ingredientId!)?.diet)
      .filter((d): d is Diet => !!d),
  );
}
