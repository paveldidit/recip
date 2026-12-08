import { describe, expect, it } from 'vitest';
import type { RecipeIngredient } from '@recip/shared';
import { displayIngredient, groupIngredients, scaleFactor } from './ingredient-display';

describe('servings scaling display', () => {
  const flour: RecipeIngredient = { raw: '250 g Mehl', name: 'Mehl', amount: 250, unit: 'g' };
  it('scales amounts with the factor', () => {
    expect(displayIngredient(flour, scaleFactor(4, 2)).quantity).toBe('500 g');
    expect(displayIngredient(flour, scaleFactor(1, 2)).quantity).toBe('125 g');
  });
  it('shows fractions for pieces and spoons', () => {
    const egg: RecipeIngredient = { raw: '1 Ei', name: 'Ei', amount: 1, unit: 'Stk' };
    expect(displayIngredient(egg, 1.5).quantity).toMatch(/1 ½|2/);
    const oil: RecipeIngredient = { raw: '1 EL Öl', name: 'Öl', amount: 1, unit: 'EL' };
    expect(displayIngredient(oil, 0.5).quantity).toContain('½');
  });
  it('keeps amount-less ingredients and falls back to the raw text', () => {
    const d = displayIngredient({ raw: 'Salz nach Geschmack' }, 2);
    expect(d.quantity).toBe('');
    expect(d.name).toBe('Salz nach Geschmack');
  });
  it('guards broken base servings', () => {
    expect(scaleFactor(4, 0)).toBe(1);
  });
  it('groups consecutive ingredients by heading', () => {
    const g = groupIngredients([{ group: 'Teig' }, { group: 'Teig' }, { group: undefined }, { group: 'Sauce' }]);
    expect(g.map((x) => [x.group, x.items.length])).toEqual([['Teig', 2], [undefined, 1], ['Sauce', 1]]);
    expect(g[0]!.items[1]!.index).toBe(1);
  });
});
