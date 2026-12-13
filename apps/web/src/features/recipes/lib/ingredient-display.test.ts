import { describe, expect, it } from 'vitest';
import type { RecipeIngredient } from '@recip/shared';
import { displayIngredient, displayScaledStep, displayStepIngredients, groupIngredients, scaleFactor } from './ingredient-display';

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

describe('step amounts in the cooking mode (decision 166)', () => {
  const list: RecipeIngredient[] = [
    { raw: '5 EL Öl', name: 'Öl', amount: 5, unit: 'EL', amountUncertain: true },
    { raw: '2 Zwiebeln', name: 'Zwiebeln', amount: 2 },
  ];
  const none = () => undefined;
  it('shows the part named in the step, scaled, with the whole amount', () => {
    const steps = ['2 EL Öl erhitzen, die Zwiebeln darin 5 Minuten anbraten.'];
    const d = displayStepIngredients(steps, 0, 'de', list, 2, none);
    expect(d.map((x) => [x.name, x.quantity, x.total, x.guessed])).toEqual([
      ['Öl', '4 EL', '10 EL', false],
      ['Zwiebeln', '4', undefined, false],
    ]);
    expect(displayScaledStep(steps[0]!, 'de', list, 2, none)).toBe('4 EL Öl erhitzen, die Zwiebeln darin 5 Minuten anbraten.');
    expect(displayScaledStep(steps[0]!, 'de', list, 1, none)).toBe(steps[0]);
  });
});

describe('water and salt as a tool (F20)', () => {
  const list: RecipeIngredient[] = [
    { raw: '500 g Kartoffeln', name: 'Kartoffeln', amount: 500, unit: 'g' },
    { raw: '100 ml Wasser', name: 'Wasser', amount: 100, unit: 'ml', amountUncertain: true },
    { raw: '1 TL Salz', name: 'Salz', amount: 1, unit: 'TL' },
  ];
  const none = () => undefined;
  it('shows only the name, without amount and "von …"', () => {
    const d = displayStepIngredients(['Kartoffeln in Salzwasser kochen.'], 0, 'de', list, 2, none);
    expect(d.map((x) => [x.name, x.quantity, x.total, x.guessed])).toEqual([
      ['Kartoffeln', '1 kg', undefined, false],
      ['Wasser', '', undefined, false],
      ['Salz', '', undefined, false],
    ]);
  });
  it('leaves rinsing water out', () => {
    const d = displayStepIngredients(['Kartoffeln unter fließendem Wasser waschen.'], 0, 'de', list, 1, none);
    expect(d.map((x) => x.name)).toEqual(['Kartoffeln']);
  });
});
