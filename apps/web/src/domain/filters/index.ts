import { Registry, mealTypes, type FilterDefinition, type FilterState, type FilterContext, type RecipeView } from '@recip/shared';
import { t } from '../../i18n';

/**
 * Filter registry. Recipe list, random pick and leftovers all read from here.
 * New filter = one `register()` entry. See docs/extending/new-filter.md.
 */
export const filters = new Registry<FilterDefinition<never>>('filters');

const register = <V>(f: FilterDefinition<V>) => filters.register(f as unknown as FilterDefinition<never>);

register<'vegan' | 'vegetarian'>({
  id: 'diet',
  label: t.filters.diet,
  type: 'single',
  order: 10,
  options: () => [
    { value: 'vegan', label: t.diet.vegan },
    { value: 'vegetarian', label: t.diet.vegetarian },
  ],
  isActive: (v) => v === 'vegan' || v === 'vegetarian',
  // "Ernährung prüfen" recipes are left out until the diet is clear (decision 81)
  predicate: (v, value) =>
    !v.recipe.dietUnsure && (value === 'vegan' ? v.recipe.diet === 'vegan' : v.recipe.diet === 'vegan' || v.recipe.diet === 'vegetarian'),
  chipLabel: (value) => (value === 'vegan' ? t.diet.vegan : t.diet.vegetarian),
});

register<string[]>({
  id: 'cuisine',
  label: t.filters.cuisine,
  type: 'multi',
  order: 20,
  options: (ctx) => ctx.cuisines.map((c) => ({ value: c.id, label: c.label })),
  isActive: (v) => Array.isArray(v) && v.length > 0,
  predicate: (v, value) => !!v.recipe.cuisine && value.includes(v.recipe.cuisine),
  chipLabel: (value, ctx) =>
    value.map((id) => ctx.cuisines.find((c) => c.id === id)?.label ?? id).join(', '),
});

register<'hot' | 'cold'>({
  id: 'temperature',
  label: t.filters.temperature,
  type: 'single',
  order: 30,
  options: () => [
    { value: 'hot', label: t.temperature.hot },
    { value: 'cold', label: t.temperature.cold },
  ],
  isActive: (v) => v === 'hot' || v === 'cold',
  predicate: (v, value) => v.recipe.temperature === value,
  chipLabel: (value) => (value === 'hot' ? t.temperature.hot : t.temperature.cold),
});

register<boolean>({
  id: 'favorites',
  label: t.filters.favorites,
  type: 'toggle',
  order: 5,
  isActive: (v) => v === true,
  predicate: (v) => v.isFavorite,
  chipLabel: () => t.filters.favorites,
});

/** Id of the meal type filter; the start page shows it as tabs (decision 259). */
export const MEAL_TYPE_FILTER = 'mealType';

/** "Ohne Angabe" in the meal type filter: recipes without a meal type. Not a meal type itself. */
export const NO_MEAL_TYPE = 'none';

// "Gerichtart" right after "Favoriten" (F51, decision 252); a recipe fits when one of its meal types is chosen
register<string[]>({
  id: MEAL_TYPE_FILTER,
  label: t.filters.mealType,
  type: 'multi',
  order: 7,
  options: () => [...mealTypes.map((m) => ({ value: m.id, label: m.label })), { value: NO_MEAL_TYPE, label: t.filters.noMealType }],
  isActive: (v) => Array.isArray(v) && v.length > 0,
  predicate: (v, value) => {
    const own = Array.isArray(v.recipe.mealType) ? v.recipe.mealType : [];
    if (own.length === 0) return value.includes(NO_MEAL_TYPE);
    return own.some((m) => value.includes(m));
  },
  chipLabel: (value) =>
    value.map((id) => (id === NO_MEAL_TYPE ? t.filters.noMealType : (mealTypes.find((m) => m.id === id)?.label ?? id))).join(', '),
});

register<number>({
  id: 'maxTime',
  label: t.filters.maxTime,
  type: 'range',
  order: 40,
  range: { min: 10, max: 120, step: 5, unit: 'Min.', presets: [15, 30, 45, 60] },
  isActive: (v) => typeof v === 'number' && v > 0,
  predicate: (v, value) => (v.recipe.totalTimeMin ?? v.recipe.prepTimeMin ?? Infinity) <= value,
  chipLabel: (value) => `≤ ${value} Min.`,
});

register<string[]>({
  id: 'collection',
  label: t.filters.collection,
  type: 'multi',
  order: 50,
  options: (ctx) => ctx.collections.map((c) => ({ value: c.id, label: c.label })),
  isActive: (v) => Array.isArray(v) && v.length > 0,
  predicate: (v, value) => v.collectionIds.some((id) => value.includes(id)),
  chipLabel: (value, ctx) => value.map((id) => ctx.collections.find((c) => c.id === id)?.label ?? id).join(', '),
});

/** Applies all active filters. */
export function applyFilters(views: RecipeView[], state: FilterState, ctx: FilterContext): RecipeView[] {
  const active = filters.list().filter((f) => f.isActive(state[f.id] as never));
  if (active.length === 0) return views;
  return views.filter((v) => active.every((f) => f.predicate(v, state[f.id] as never, ctx)));
}

export function activeFilterCount(state: FilterState): number {
  return filters.list().filter((f) => f.isActive(state[f.id] as never)).length;
}
