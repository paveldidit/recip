import { describe, expect, it } from 'vitest';
import type { Recipe } from '@recip/shared';
import { formatRecipeShareText } from './share';

const recipe: Recipe = {
  id: 'r1',
  updatedAt: '',
  createdAt: '',
  title: 'Gemüsepfanne',
  language: 'de',
  servings: 2,
  ingredients: [
    { raw: '200 g Reis', name: 'Reis', amount: 200, unit: 'g', group: 'Basis' },
    { raw: '1 Zucchini', name: 'Zucchini', amount: 1, unit: 'Stk', group: 'Basis', note: 'gewürfelt' },
    { raw: 'Salz', name: 'Salz', optional: true },
  ],
  steps: ['Reis kochen.', 'Gemüse braten.'],
  diet: 'vegan',
  temperature: 'hot',
  tags: [],
  sourceName: 'Meine Oma',
  sourceUrl: 'https://example.org/r',
};

describe('formatRecipeShareText', () => {
  it('formats the full recipe in base servings', () => {
    const text = formatRecipeShareText(recipe);
    expect(text).toContain('Gemüsepfanne');
    expect(text).toContain('Für 2 Portionen');
    expect(text).toContain('Basis:');
    expect(text).toContain('- 200 g Reis');
    expect(text).toContain('1. Reis kochen.');
    expect(text).toContain('2. Gemüse braten.');
    expect(text).toContain('Quelle: Meine Oma – https://example.org/r');
  });

  it('scales ingredients to the chosen servings', () => {
    const text = formatRecipeShareText(recipe, { servings: 4 });
    expect(text).toContain('Für 4 Portionen');
    expect(text).toContain('- 400 g Reis');
    expect(text).toContain('2 Stk');
  });

  it('marks optional ingredients and keeps notes', () => {
    const text = formatRecipeShareText(recipe);
    expect(text).toContain('Zucchini, gewürfelt');
    expect(text).toContain('Salz (optional)');
  });

  it('shares only ingredients on request', () => {
    const text = formatRecipeShareText(recipe, { ingredientsOnly: true });
    expect(text).toContain('Kannst du das mitbringen?');
    expect(text).toContain('- 200 g Reis');
    expect(text).not.toContain('Reis kochen');
    expect(text).not.toContain('Quelle');
  });
});
