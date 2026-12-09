import { describe, expect, it } from 'vitest';
import { IngredientCatalog, type Ingredient } from '@recip/shared';
import baseIngredients from '@recip/shared/data/ingredients.base.json';
import { resolveLeftoverInput } from './leftovers';

const catalog = new IngredientCatalog(baseIngredients as Ingredient[]);

describe('resolveLeftoverInput (U11, U12)', () => {
  it('takes every part of a comma or "und" list', () => {
    expect(resolveLeftoverInput('reis, hähnchen', catalog)).toEqual({ found: ['rice', 'chicken-whole'], unknown: [] });
    expect(resolveLeftoverInput('Eier, Zwiebel und Feta', catalog).found).toEqual(['egg', 'onion', 'feta']);
  });
  it('accepts typos', () => {
    expect(resolveLeftoverInput('zwibel, Kartofeln', catalog).found).toEqual(['onion', 'potato']);
  });
  it('keeps sentences working and reports unknown parts', () => {
    expect(resolveLeftoverInput('übrige gekochte Kartoffeln von gestern', catalog).found).toEqual(['potato']);
    expect(resolveLeftoverInput('reis, xyzqq', catalog)).toEqual({ found: ['rice'], unknown: ['xyzqq'] });
  });
});
