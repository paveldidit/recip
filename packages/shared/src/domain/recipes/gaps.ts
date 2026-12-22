import type { Recipe } from '../../models/recipe';
import { Registry, type Registrable } from '../../registry/registry';

/**
 * Missing details of a recipe for the page "Angaben ergänzen" (F57, decision 258).
 * Every kind of gap is one registry entry, so a later one (e.g. the time) is one more entry.
 */
export interface GapContext {
  /** Cuisine ids that can still be chosen (config + own, without hidden ones). */
  cuisineIds: ReadonlySet<string>;
}

export interface GapDefinition extends Registrable {
  /** Stored in `Recipe.gapsDismissed` once the user taps "Fehlt nichts". */
  id: string;
  /** true when the recipe lacks this detail. */
  missing: (recipe: Recipe, ctx: GapContext) => boolean;
}

export const gapRegistry = new Registry<GapDefinition>('gaps').registerAll([
  { id: 'diet', order: 10, missing: (r) => !!r.dietUnsure && !r.dietManual },
  { id: 'cuisine', order: 20, missing: (r, ctx) => !r.cuisine || !ctx.cuisineIds.has(r.cuisine) },
  { id: 'mealType', order: 30, missing: (r) => !r.mealType || r.mealType.length === 0 },
  { id: 'image', order: 40, missing: (r) => !r.image },
  // same rule as "Nicht zugeordnet" in the editor: a line with a name but without catalog ingredient
  { id: 'ingredients', order: 50, missing: (r) => r.ingredients.some((i) => !!i.name?.trim() && !i.ingredientId) },
  { id: 'amount', order: 60, missing: (r) => r.ingredients.some((i) => !!i.amountUncertain) },
]);

/**
 * Open gaps of a recipe in registry order. Recipes under "Neu importiert" and deleted ones have none;
 * a gap marked with "Fehlt nichts" (`gapsDismissed`) no longer counts, even if it is filled and emptied again.
 */
export function recipeGaps(recipe: Recipe, ctx: GapContext, registry: Registry<GapDefinition> = gapRegistry): string[] {
  if (recipe.inbox || recipe.deleted) return [];
  const dismissed = new Set(recipe.gapsDismissed ?? []);
  return registry
    .list()
    .filter((g) => !dismissed.has(g.id) && g.missing(recipe, ctx))
    .map((g) => g.id);
}

export interface RecipeGapRow {
  recipe: Recipe;
  gaps: string[];
}

/** Recipes with at least one open gap: most gaps first, then by title (German collation). */
export function gapRows(recipes: readonly Recipe[], ctx: GapContext, registry: Registry<GapDefinition> = gapRegistry): RecipeGapRow[] {
  return recipes
    .map((recipe) => ({ recipe, gaps: recipeGaps(recipe, ctx, registry) }))
    .filter((row) => row.gaps.length > 0)
    .sort((a, b) => b.gaps.length - a.gaps.length || a.recipe.title.localeCompare(b.recipe.title, 'de', { sensitivity: 'base' }));
}

/** Number of recipes per gap (for the chips at the top of the page). */
export function gapCounts(rows: readonly RecipeGapRow[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) for (const g of row.gaps) counts.set(g, (counts.get(g) ?? 0) + 1);
  return counts;
}

/** `gapsDismissed` with one more gap (no duplicates, unknown ids from newer app versions stay). */
export function withGapDismissed(recipe: Pick<Recipe, 'gapsDismissed'>, gap: string): string[] {
  const list = recipe.gapsDismissed ?? [];
  return list.includes(gap) ? [...list] : [...list, gap];
}
