import { describe, expect, it } from 'vitest';
import type { Recipe } from '@recip/shared';
import { buildSearchIndex, searchRecipeIds } from './search';

const base = { language: 'de' as const, servings: 2, steps: [] as string[], diet: 'vegan' as const, temperature: 'hot' as const, createdAt: '', updatedAt: '' };
const recipes: Recipe[] = [
  { ...base, id: 'a', title: 'Spätzle mit Linsen', ingredients: [{ raw: '300 g Linsen', name: 'Linsen' }], tags: ['schwäbisch'] },
  { ...base, id: 'b', title: 'Tomatensuppe', ingredients: [{ raw: '500 g Tomaten', name: 'Tomaten' }, { raw: '1 Zwiebel', name: 'Zwiebel' }], tags: ['schnell'] },
  { ...base, id: 'c', title: 'Zucchini-Pfanne', ingredients: [{ raw: '2 Zucchini', name: 'Zucchini' }], tags: ['Pfanne'] },
];

describe('search service', () => {
  const index = buildSearchIndex(recipes);

  it('returns undefined for an empty query', () => {
    expect(searchRecipeIds(index, '  ')).toBeUndefined();
  });
  it('finds by title prefix', () => {
    expect(searchRecipeIds(index, 'tomat')).toEqual(['b']);
  });
  it('is fuzzy (typo)', () => {
    expect(searchRecipeIds(index, 'zuchini')).toContain('c');
  });
  it('folds umlauts', () => {
    expect(searchRecipeIds(index, 'spaetzle')).toContain('a');
    expect(searchRecipeIds(index, 'SPÄTZLE')).toContain('a');
  });
  it('searches ingredient names and tags', () => {
    expect(searchRecipeIds(index, 'zwiebel')).toEqual(['b']);
    expect(searchRecipeIds(index, 'schnell')).toEqual(['b']);
  });
  it('finds ingredients in both languages via the catalog', () => {
    const garlic = { id: 'garlic', name: 'Knoblauch', synonyms: ['knoblauchzehe', 'garlic'], category: 'veg', diet: 'vegan' as const, isStaple: false };
    const withCatalog = buildSearchIndex(
      [{ ...base, id: 'g', title: 'Aioli', ingredients: [{ raw: '2 cloves garlic', name: 'garlic', ingredientId: 'garlic' }], tags: [] }],
      (id) => (id === 'garlic' ? garlic : undefined),
    );
    expect(searchRecipeIds(withCatalog, 'knoblauch')).toEqual(['g']);
    expect(searchRecipeIds(withCatalog, 'garlic')).toEqual(['g']);
  });
  it('finds word parts from 3 letters, prefixes as before', () => {
    expect(searchRecipeIds(index, 'suppe')).toEqual(['b']);
    expect(searchRecipeIds(index, 'pfanne')).toEqual(['c']);
    expect(searchRecipeIds(index, 'su')).toEqual([]);
  });
  it('combines all words unless asked for any', () => {
    expect(searchRecipeIds(index, 'linsen tomaten')).toEqual([]);
    expect(searchRecipeIds(index, 'linsen tomaten', 'any')?.sort()).toEqual(['a', 'b']);
  });
  it('returns nothing for unknown words', () => {
    expect(searchRecipeIds(index, 'qqqqxxxx')).toEqual([]);
  });
});
