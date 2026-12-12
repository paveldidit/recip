import { describe, expect, it } from 'vitest';
import type { FilterContext, Recipe, RecipeView } from '@recip/shared';
import { buildSearchIndex } from '../../../services/search';
import { queryRecipes } from './list-model';
import { generateViews } from './sample-data';

const ctx: FilterContext = {
  cuisines: [{ id: 'italian', label: 'Italienisch' }],
  collections: [{ id: 'c1', label: 'Test' }],
  ingredient: () => undefined,
  now: new Date(),
};

const base = { language: 'de' as const, servings: 2, steps: [] as string[], temperature: 'hot' as const, createdAt: '', updatedAt: '' };
const small: RecipeView[] = [
  { ...base, id: 'v', title: 'Linsen-Dal', diet: 'vegan', cuisine: 'italian', totalTimeMin: 25, ingredients: [{ raw: '200 g Linsen', name: 'Linsen' }], tags: [] },
  { ...base, id: 'm', title: 'Linsen mit Speck', diet: 'meat', totalTimeMin: 60, ingredients: [{ raw: '200 g Linsen', name: 'Linsen' }], tags: [] },
  { ...base, id: 'u', title: 'Linsensalat', diet: 'vegan', dietUnsure: true, ingredients: [], tags: ['quick'] },
  { ...base, id: 'p', title: 'Kürbissuppe', diet: 'vegan', ingredients: [{ raw: '1 Kürbis', name: 'Kürbis' }], tags: [] },
].map((recipe) => ({ recipe: recipe as Recipe, isFavorite: false }) as RecipeView);

describe('search words (decisions 82, 83)', () => {
  const index = buildSearchIndex(small.map((v) => v.recipe));
  const run = (query: string) => queryRecipes({ views: small, filters: {}, ctx, query, index, sortId: 'alpha' });
  const ids = (query: string) => run(query).views.map((v) => v.recipe.id);

  it('uses diet, time and cuisine words as filters', () => {
    expect(ids('vegane linsen')).toEqual(['v']);
    expect(run('vegane linsen').keywords.map((k) => k.id)).toEqual(['vegan']);
    expect(ids('Linsen schnell').sort()).toEqual(['u', 'v']);
    expect(ids('italienische linsen')).toEqual(['v']);
    expect(ids('vegan')).toEqual(['p', 'v']);
  });

  it('ignores emojis in the search (section 3)', () => {
    expect(ids('Kürbis🎃')).toEqual(['p']);
    expect(ids('🎃 kürbis 😋')).toEqual(['p']);
    expect(ids('🍝').length).toBe(4);
  });

  it('shows similar recipes instead of silently matching any word', () => {
    const r = run('linsen kokos');
    expect(r.similar).toBe(true);
    expect(r.views.length).toBe(3);
    expect(run('linsen').similar).toBe(false);
    // filter word left nothing: the text matches without it are similar
    const s = run('vegan speck');
    expect(s.views.map((v) => v.recipe.id)).toEqual(['m']);
    expect(s.similar).toBe(true);
  });

  it('finds word parts', () => {
    expect(ids('suppe')).toEqual(['p']);
  });
});

describe('recipe list with 1000 recipes', () => {
  const views = generateViews(1000);
  const index = buildSearchIndex(views.map((v) => v.recipe));

  it('filters + sorts + searches in well under 100 ms', () => {
    const start = performance.now();
    const filtered = queryRecipes({ views, filters: { diet: 'vegetarian', cuisine: ['italian', 'indian'], maxTime: 90 }, ctx, query: '', index, sortId: 'alpha' }).views;
    const searched = queryRecipes({ views, filters: {}, ctx, query: 'zucchini pasta', index, sortId: 'recent' }).views;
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
    const r = queryRecipes({ views, filters: {}, ctx, query: '', index, sortId: 'alpha' }).views;
    const titles = r.map((v) => v.recipe.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, 'de')));
  });
});
