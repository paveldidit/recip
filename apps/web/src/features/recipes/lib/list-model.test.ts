import { describe, expect, it } from 'vitest';
import type { FilterContext } from '@recip/shared';
import { buildSearchIndex } from '../../../services/search';
import { queryRecipes } from './list-model';
import { generateViews } from './sample-data';

const ctx: FilterContext = {
  cuisines: [{ id: 'italian', label: 'Italienisch' }],
  collections: [{ id: 'c1', label: 'Test' }],
  ingredient: () => undefined,
  now: new Date(),
};

describe('recipe list with 1000 recipes', () => {
  const views = generateViews(1000);
  const index = buildSearchIndex(views.map((v) => v.recipe));

  it('filters + sorts + searches in well under 100 ms', () => {
    const start = performance.now();
    const filtered = queryRecipes({ views, filters: { diet: 'vegetarian', cuisine: ['italian', 'indian'], maxTime: 90 }, ctx, query: '', index, sortId: 'alpha' });
    const searched = queryRecipes({ views, filters: {}, ctx, query: 'zucchini pasta', index, sortId: 'recent' });
    const elapsed = performance.now() - start;
    expect(filtered.length).toBeGreaterThan(0);
    expect(searched.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(100);
  });

  it('builds the search index for 1000 recipes quickly', () => {
    const start = performance.now();
    buildSearchIndex(views.map((v) => v.recipe));
    expect(performance.now() - start).toBeLessThan(1500);
  });

  it('keeps the chosen sort order', () => {
    const r = queryRecipes({ views, filters: {}, ctx, query: '', index, sortId: 'alpha' });
    const titles = r.map((v) => v.recipe.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, 'de')));
  });
});
