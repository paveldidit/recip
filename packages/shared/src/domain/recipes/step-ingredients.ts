import type { Ingredient } from '../../models/ingredient';
import type { RecipeIngredient } from '../../models/recipe';
import { foldText } from '../ingredients/normalize';

/** Returns the recipe ingredients mentioned in a step text (by name or catalog synonyms). */
export function ingredientsForStep(
  step: string,
  ingredients: RecipeIngredient[],
  lookup: (id: string) => Ingredient | undefined,
): RecipeIngredient[] {
  const text = ` ${foldText(step)} `;
  return ingredients.filter((ing) => {
    const names = [ing.name ?? ''];
    const cat = ing.ingredientId ? lookup(ing.ingredientId) : undefined;
    if (cat) names.push(cat.name, ...cat.synonyms);
    return names
      .map(foldText)
      .filter((n) => n.length >= 3)
      .some((n) => text.includes(` ${n}`) || text.includes(`${n} `));
  });
}
