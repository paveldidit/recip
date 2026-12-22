import { describe, expect, it } from 'vitest';
import type { FilterContext, Recipe, RecipeView } from '@recip/shared';
import { applyFilters, filters, NO_MEAL_TYPE } from './index';

const ctx: FilterContext = { cuisines: [], collections: [], ingredient: () => undefined, now: new Date() };
const base = { language: 'de' as const, servings: 2, steps: [] as string[], temperature: 'hot' as const, createdAt: '', updatedAt: '', ingredients: [], tags: [] };
const views: RecipeView[] = [
  { ...base, id: 'salad', title: 'Gurkensalat', diet: 'vegan', mealType: ['salad'] },
  { ...base, id: 'soup', title: 'Linsensuppe', diet: 'vegan', mealType: ['soup', 'main'] },
  { ...base, id: 'cake', title: 'Apfelkuchen', diet: 'vegetarian', mealType: ['dessert', 'baking'] },
  { ...base, id: 'steak', title: 'Steak', diet: 'meat', mealType: ['main'] },
  { ...base, id: 'none', title: 'Ohne Art', diet: 'vegan' },
  { ...base, id: 'empty', title: 'Leere Art', diet: 'meat', mealType: [] },
  { ...base, id: 'odd', title: 'Unbekannte Art', diet: 'vegan', mealType: ['brunch'] },
].map((recipe) => ({ recipe: recipe as Recipe, isFavorite: false, cookCount: 0, collectionIds: [] }));

const ids = (state: Record<string, unknown>) => applyFilters(views, state, ctx).map((v) => v.recipe.id);

describe('meal type filter (F51, decision 252)', () => {
  it('comes right after the favourites', () => {
    expect(filters.list().map((f) => f.id)).toEqual(['favorites', 'mealType', 'diet', 'cuisine', 'temperature', 'maxTime', 'collection']);
  });

  it('offers the meal types and "Ohne Angabe" last', () => {
    const def = filters.get('mealType')!;
    const options = def.options!(ctx);
    expect(options[0]).toEqual({ value: 'breakfast', label: 'Frühstück' });
    expect(options.at(-1)).toEqual({ value: NO_MEAL_TYPE, label: 'Ohne Angabe' });
    expect(options.map((o) => o.label)).toContain('Hauptgericht');
  });

  it('keeps recipes with one of the chosen meal types', () => {
    expect(ids({ mealType: ['salad'] })).toEqual(['salad']);
    expect(ids({ mealType: ['salad', 'dessert'] })).toEqual(['salad', 'cake']);
    // a recipe with two meal types fits each of them
    expect(ids({ mealType: ['main'] })).toEqual(['soup', 'steak']);
    expect(ids({ mealType: ['soup'] })).toEqual(['soup']);
  });

  it('finds recipes without a meal type under "Ohne Angabe", also together with others', () => {
    expect(ids({ mealType: [NO_MEAL_TYPE] })).toEqual(['none', 'empty']);
    expect(ids({ mealType: [NO_MEAL_TYPE, 'salad'] })).toEqual(['salad', 'none', 'empty']);
  });

  it('is off when nothing is chosen and copes with unknown values', () => {
    expect(ids({ mealType: [] })).toHaveLength(views.length);
    expect(ids({ mealType: ['brunch'] })).toEqual(['odd']);
    expect(filters.get('mealType')!.chipLabel(['salad', 'unknown', NO_MEAL_TYPE] as never, ctx)).toBe('Salat, unknown, Ohne Angabe');
  });

  it('combines with the diet filter', () => {
    expect(ids({ mealType: ['main', NO_MEAL_TYPE], diet: 'vegan' })).toEqual(['soup', 'none']);
  });
});
