import { describe, expect, it } from 'vitest';
import { IngredientCatalog, draftFromImported, splitCombinedLine, cuisines, type Ingredient } from '../src';
import base from '../data/ingredients.base.json';

const catalog = new IngredientCatalog(base as Ingredient[]);

describe('splitCombinedLine', () => {
  it('splits known combined staples', () => {
    expect(splitCombinedLine('Salz und Pfeffer', catalog)).toEqual(['Salz', 'Pfeffer']);
    expect(splitCombinedLine('salt & pepper', catalog)).toEqual(['salt', 'pepper']);
  });
  it('keeps lines with amounts or unknown parts', () => {
    expect(splitCombinedLine('2 EL Öl und Essig', catalog)).toEqual(['2 EL Öl und Essig']);
    expect(splitCombinedLine('Brot und Spiele', catalog)).toEqual(['Brot und Spiele']);
  });
});

describe('draftFromImported', () => {
  it('runs the full pipeline (parse, metric, match, classify)', () => {
    const d = draftFromImported(
      {
        title: 'Simple Chickpea Curry',
        extractor: 'test',
        servings: 4,
        ingredients: [{ text: '1 cup flour' }, { text: '1 can chickpeas' }, { text: 'salt and pepper' }, { text: '1 tbsp curry powder' }],
        steps: ['Preheat the oven to 400°F.', 'Simmer for 15 minutes.'],
      },
      { catalog, cuisineIds: cuisines.map((c) => c.id) },
    );
    expect(d.language).toBe('en');
    expect(d.ingredients[0]).toMatchObject({ amount: 125, unit: 'g', ingredientId: 'flour' });
    expect(d.ingredients.map((i) => i.ingredientId)).toContain('salt');
    expect(d.ingredients.map((i) => i.ingredientId)).toContain('pepper');
    expect(d.steps[0]).toContain('200 °C');
    expect(d.diet).toBe('vegan');
    expect(d.cuisine).toBe('indian');
    expect(d.temperature).toBe('hot');
  });
});
