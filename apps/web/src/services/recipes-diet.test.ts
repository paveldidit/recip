import { beforeAll, describe, expect, it } from 'vitest';
import type { FilterContext, Recipe, RecipeView } from '@recip/shared';
import { initDevice } from '../data/device';
import { repos } from '../repositories';
import { filters } from '../domain/filters';
import { reclassifyDiets, saveRecipe } from './recipes';

beforeAll(async () => {
  await initDevice();
});

type Draft = Parameters<typeof saveRecipe>[0];
const draft = (title: string, lines: string[], extra: Partial<Draft> = {}) =>
  ({ title, servings: 2, ingredients: lines.map((raw) => ({ raw, name: raw })), steps: [], tags: [], ...extra }) as unknown as Draft;

describe('diet with unknown ingredients (U8)', () => {
  it('flags a recipe with an unknown ingredient as "check diet"', async () => {
    const r = await saveRecipe(draft('Unbekannt', ['Tomaten', 'Zauberwurzel']));
    expect(r.diet).toBe('vegan');
    expect(r.dietUnsure).toBe(true);
    const known = await saveRecipe(draft('Bekannt', ['Tomaten', 'Nudeln']));
    expect(known.dietUnsure).toBeUndefined();
  });

  it('keeps a manual diet and does not flag it', async () => {
    const r = await saveRecipe(draft('Manuell', ['Zauberwurzel'], { diet: 'vegetarian', dietManual: true }));
    expect(r.diet).toBe('vegetarian');
    expect(r.dietUnsure).toBeUndefined();
  });

  it('re-classifies stored recipes whose diet is out of date', async () => {
    const r = await saveRecipe(draft('Veraltet', ['Lachs', 'Tomaten']));
    expect(r.diet).toBe('pescatarian');
    // simulate a recipe stored under older rules
    await repos.recipes.put({ ...(await repos.recipes.get(r.id))!, diet: 'vegan', dietUnsure: true });
    expect(await reclassifyDiets()).toBeGreaterThanOrEqual(1);
    const after = await repos.recipes.get(r.id);
    expect(after?.diet).toBe('pescatarian');
    expect(after?.dietUnsure).toBeUndefined();
    // nothing left to change
    expect(await reclassifyDiets()).toBe(0);
  });

  it('leaves unsure recipes out of the diet filter', () => {
    const diet = filters.get('diet')!;
    const view = (recipe: Partial<Recipe>) => ({ recipe: recipe as Recipe, isFavorite: false }) as RecipeView;
    const ctx = {} as FilterContext;
    expect(diet.predicate(view({ diet: 'vegan' }), 'vegan' as never, ctx)).toBe(true);
    expect(diet.predicate(view({ diet: 'vegan', dietUnsure: true }), 'vegan' as never, ctx)).toBe(false);
    expect(diet.predicate(view({ diet: 'vegan', dietUnsure: true }), 'vegetarian' as never, ctx)).toBe(false);
  });
});
