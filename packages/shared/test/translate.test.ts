import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { IngredientCatalog, buildIngredient, germanIngredientName, type Ingredient } from '../src';

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const de = (line: string) => germanIngredientName(buildIngredient(line, catalog, { language: 'en' }), catalog);

describe('germanIngredientName', () => {
  it('translates known English ingredients, with German plural where known', () => {
    expect(de('3 cloves garlic')).toBe('Knoblauch');
    expect(de('200 g cherry tomatoes')).toBe('Kirschtomaten');
    expect(de('2 tbsp olive oil')).toBe('Olivenöl');
    expect(de('100 ml heavy cream')).toBe('Sahne');
    expect(de('1 cup rice')).toBe('Reis');
  });

  it('translates varieties to their German name instead of the generic one', () => {
    expect(de('1 cup jasmine rice')).toBe('Jasminreis');
    expect(de('1 tbsp dijon mustard')).toBe('Dijonsenf');
    expect(de('200 g puy lentils')).toBe('Puy-Linsen');
    expect(de('150 g greek yogurt')).toBe('Griechischer Joghurt');
    expect(de('2 sea bass fillets')).toBe('Wolfsbarsch');
  });

  it('keeps varieties without a known German name instead of generalising them', () => {
    expect(de('250 g tagliatelle')).toBeUndefined();
    expect(de('100 g pancetta')).toBeUndefined();
  });

  it('leaves unknown ingredients and German names alone', () => {
    expect(de('1 tsp sumac-za’atar blend')).toBeUndefined();
    expect(germanIngredientName(buildIngredient('2 Zwiebeln', catalog, { language: 'de' }), catalog)).toBeUndefined();
  });
});
