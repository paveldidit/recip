import { describe, expect, it } from 'vitest';
import { convertAmount, formatAmount, formatQuantity, getUnit, roundAmount, scaleIngredient, toMetric, unitsCompatible } from '../src';

describe('toMetric', () => {
  it('converts cups of dry goods to grams via density', () => {
    expect(toMetric({ amount: 1, unit: 'cup' }, { densityGPerMl: 0.52 })).toEqual({ amount: 125, unit: 'g' });
    expect(toMetric({ amount: 1, unit: 'cup' }, { densityGPerMl: 0.83 })).toEqual({ amount: 200, unit: 'g' });
    expect(toMetric({ amount: 1.5, unit: 'cup' }, { densityGPerMl: 0.79 })).toEqual({ amount: 280, unit: 'g' });
    expect(toMetric({ amount: 2, amountMax: 3, unit: 'cup' }, { densityGPerMl: 0.375 })).toEqual({ amount: 180, amountMax: 270, unit: 'g' });
  });
  it('converts cups of liquids to ml', () => {
    expect(toMetric({ amount: 1, unit: 'cup' })).toEqual({ amount: 240, unit: 'ml' });
    expect(toMetric({ amount: 0.5, unit: 'cup' })).toEqual({ amount: 120, unit: 'ml' });
    expect(toMetric({ amount: 0.25, unit: 'cup' })).toEqual({ amount: 60, unit: 'ml' });
  });
  it('converts weights', () => {
    expect(toMetric({ amount: 8, unit: 'oz' })).toEqual({ amount: 225, unit: 'g' });
    expect(toMetric({ amount: 7, unit: 'oz' })).toEqual({ amount: 200, unit: 'g' });
    expect(toMetric({ amount: 1, unit: 'lb' })).toEqual({ amount: 450, unit: 'g' });
    expect(toMetric({ amount: 3, unit: 'lb' })).toEqual({ amount: 1.36, unit: 'kg' });
  });
  it('converts fluid measures', () => {
    expect(toMetric({ amount: 8, unit: 'floz' })).toEqual({ amount: 240, unit: 'ml' });
    expect(toMetric({ amount: 1, unit: 'floz' })).toEqual({ amount: 30, unit: 'ml' });
    expect(toMetric({ amount: 1, unit: 'pint' })).toEqual({ amount: 470, unit: 'ml' });
    expect(toMetric({ amount: 1, unit: 'quart' })).toEqual({ amount: 950, unit: 'ml' });
    expect(toMetric({ amount: 2, unit: 'quart' })).toEqual({ amount: 1.89, unit: 'l' });
  });
  it('leaves metric and unitless values alone', () => {
    const g = { amount: 200, unit: 'g' };
    expect(toMetric(g)).toBe(g);
    const none = { amount: 3 };
    expect(toMetric(none)).toBe(none);
    expect(toMetric({ amount: 2, unit: 'EL' })).toEqual({ amount: 2, unit: 'EL' });
  });
  it('resolves spoon aliases to EL/TL', () => {
    expect(getUnit('tbsp')?.id).toBe('EL');
    expect(getUnit('tsp')?.id).toBe('TL');
    expect(getUnit('Eßl.')?.id).toBe('EL');
  });
});

describe('unit helpers', () => {
  it('converts and checks compatibility', () => {
    expect(convertAmount(1, 'kg', 'g')).toBe(1000);
    expect(convertAmount(2, 'EL', 'ml')).toBe(30);
    expect(convertAmount(1, 'g', 'ml')).toBeUndefined();
    expect(unitsCompatible('g', 'kg')).toBe(true);
    expect(unitsCompatible('g', 'ml')).toBe(false);
  });
});

describe('roundAmount', () => {
  it.each([
    [0.4999, 'Stk', 0.5],
    [1.49, 'Stk', 1.5],
    [2.26, 'Zehe', 2.5],
    [0.1, 'Stk', 0.5],
    [123.4, 'g', 125],
    [7.3, 'g', 7.5],
    [12.4, 'g', 12],
    [503, 'g', 500],
    [0.333, 'EL', 0.5],
    [1.2, 'TL', 1],
    [1.23, 'kg', 1.25],
    [1.04, 'l', 1.05],
    [2.9, undefined, 3],
    [1.75, 'Prise', 2],
  ])('%s %s → %s', (value, unit, expected) => {
    expect(roundAmount(value, unit)).toBe(expected);
  });
});

describe('scaleIngredient', () => {
  it('scales amounts and ranges and keeps the rest', () => {
    const r = scaleIngredient({ raw: 'x', name: 'Mehl', amount: 200, amountMax: 250, unit: 'g' }, 1.5);
    expect(r).toMatchObject({ amount: 300, amountMax: 375, unit: 'g', name: 'Mehl' });
    const same = { raw: 'x', amount: 1 };
    expect(scaleIngredient(same, 1)).toBe(same);
    expect(scaleIngredient({ raw: 'Salz' }, 3)).toEqual({ raw: 'Salz' });
  });
});

describe('formatAmount / formatQuantity', () => {
  it.each([
    [0.5, 'Stk', '½'],
    [1.5, 'Stk', '1 ½'],
    [0.25, 'EL', '¼'],
    [2.75, 'TL', '2 ¾'],
    [3, 'Stk', '3'],
    [1.5, 'EL', '1 ½'],
    [0.333, 'Zehe', '⅓'],
    [1.5, 'kg', '1,5'],
    [200, 'g', '200'],
    [0.75, 'l', '0,75'],
    [2.5, undefined, '2 ½'],
  ])('amount %s %s → %s', (value, unit, expected) => {
    expect(formatAmount(value, unit)).toBe(expected);
  });

  it('formats quantities with unit labels', () => {
    expect(formatQuantity({ amount: 200, unit: 'g' })).toBe('200 g');
    expect(formatQuantity({ amount: 1.5, unit: 'EL' })).toBe('1 ½ EL');
    expect(formatQuantity({ amount: 2, amountMax: 3, unit: 'Stk' })).toBe('2–3 Stk.');
    expect(formatQuantity({ amount: 1, unit: 'Dose' })).toBe('1 Dose');
    expect(formatQuantity({ amount: 2, unit: 'Dose' })).toBe('2 Dosen');
    expect(formatQuantity({ amount: 3 })).toBe('3');
    expect(formatQuantity({ amount: 1500, unit: 'g' })).toBe('1,5 kg');
    expect(formatQuantity({})).toBe('');
  });
});
