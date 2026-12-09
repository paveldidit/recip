/**
 * Catalog ingredients that stand in for each other in "Was muss weg?": whoever has
 * "Hähnchen" can cook a recipe with "Hähnchenbrust" (and the other way round).
 * Only kinds of the same thing – not products made from it (Tomatenmark ≠ Tomate).
 * Ids from `data/ingredients.base.json`.
 */
export const ingredientFamilies: readonly (readonly string[])[] = [
  ['chicken-whole', 'chicken-breast', 'chicken-thigh', 'cooked-chicken'],
  ['onion', 'red-onion'],
  ['tomato', 'cherry-tomato'],
  ['bell-pepper', 'red-bell-pepper', 'yellow-bell-pepper', 'green-bell-pepper', 'pointed-pepper'],
  ['white-cabbage', 'savoy-cabbage'],
  ['mushroom', 'oyster-mushroom'],
  ['rice', 'brown-rice'],
  ['pasta', 'egg-pasta'],
  ['lentils-brown', 'lentils-red'],
  ['cheese', 'grated-cheese'],
  ['beef', 'steak'],
];

/** Family members of an ingredient id, including itself. */
export function ingredientFamily(id: string): readonly string[] {
  return ingredientFamilies.find((f) => f.includes(id)) ?? [id];
}
