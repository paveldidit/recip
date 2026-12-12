import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { IngredientCatalog, buildIngredient, formatAmount, scaleStepText, stepIngredientAmounts, type Ingredient } from '../src';

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const lookup = (id: string) => catalog.get(id);
const ings = ['5 EL Olivenöl', '3 Zwiebeln', '250 g Butter', '200 ml Sahne', '4 Eier', '1 Prise Salz'].map((l) => buildIngredient(l, catalog));
const name = (i: number) => ings[i]!.ingredientId;

/** "ingredientId source amount unit" per item, e.g. "olive-oil step 2 EL". */
function run(steps: string[], index = steps.length - 1, list = ings): string[] {
  return stepIngredientAmounts(steps, index, list, lookup).items.map((it) =>
    [list[it.ingredientIndex]!.ingredientId, it.source, it.quantity ? `${it.quantity.amount}${it.quantity.amountMax ? `-${it.quantity.amountMax}` : ''} ${it.quantity.unit ?? ''}`.trim() : '']
      .join(' ')
      .trim(),
  );
}

describe('stepIngredientAmounts', () => {
  it('takes the amount written before the ingredient', () => {
    expect(run(['2 EL Olivenöl in einer Pfanne erhitzen.'])).toEqual([`${name(0)} step 2 EL`]);
    expect(run(['2 EL gutes Olivenöl erhitzen.'])).toEqual([`${name(0)} step 2 EL`]);
    expect(run(['2 Zwiebeln schälen und würfeln.'])).toEqual([`${name(1)} step 2`]);
    expect(run(['2 große Zwiebeln schälen.'])).toEqual([`${name(1)} step 2`]);
  });

  it('takes an amount in brackets after the ingredient', () => {
    expect(run(['Das Olivenöl (2 EL) erhitzen.'])).toEqual([`${name(0)} step 2 EL`]);
    expect(run(['Die Butter (ca. 100 g) schmelzen.'])).toEqual([`${name(2)} step 100 g`]);
  });

  it('reads fractions, decimals and ranges', () => {
    expect(run(['1 ½ EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1.5 EL`]);
    expect(run(['1,5 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1.5 EL`]);
    expect(run(['1–2 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1-2 EL`]);
    expect(run(['1 bis 2 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1-2 EL`]);
  });

  it('keeps a unit different from the list', () => {
    expect(run(['100 g Sahne unterrühren.'])).toEqual([`${name(3)} step 100 g`]);
    expect(run(['3 Esslöffel Butter schmelzen.'])).toEqual([`${name(2)} step 3 EL`]);
  });

  it('adds up the same ingredient named twice', () => {
    expect(run(['2 EL Olivenöl erhitzen, Zwiebeln darin anbraten und 1 EL Olivenöl nachgießen.'])).toEqual([`${name(0)} step 3 EL`, `${name(1)} list`]);
    expect(run(['1 EL Olivenöl erhitzen, später 1 TL Olivenöl dazu.'])).toEqual([`${name(0)} step 1.3333 EL`]);
    // units that do not fit together: the whole amount
    expect(run(['100 g Butter schmelzen, dann 1 Stück Butter dazu.'])).toEqual([`${name(2)} list`]);
  });

  it('ignores numbers that are no amount', () => {
    expect(run(['Die Zwiebeln 2 Minuten anbraten.'])).toEqual([`${name(1)} list`]);
    expect(run(['Im Ofen bei 200 °C backen, die Butter schmelzen.'])).toEqual([`${name(2)} list`]);
    expect(run(['Wie in Schritt 2 die Butter schmelzen.'])).toEqual([`${name(2)} list`]);
    expect(run(['Nach 10 Minuten in Olivenöl wenden.'])).toEqual([`${name(0)} list`]);
    expect(run(['2 Minuten rühren, dann Sahne dazugeben.'])).toEqual([`${name(3)} list`]);
    expect(run(['Die Butter aus Schritt 2 dazugeben.'])).toEqual([`${name(2)} list`]);
    expect(run(['Von 4 die Eier trennen.'])).toEqual([`${name(4)} list`]);
  });

  it('keeps the whole amount without a hint, as before', () => {
    expect(run(['Das Olivenöl erhitzen.'])).toEqual([`${name(0)} list`]);
    // the step names the full amount: nothing to mark
    expect(run(['5 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} list`]);
  });

  it('understands half and the rest', () => {
    expect(run(['Die Hälfte der Butter schmelzen.'])).toEqual([`${name(2)} half 125 g`]);
    expect(run(['2 EL Olivenöl erhitzen.', 'Die Zwiebeln im restlichen Olivenöl anbraten.'])).toEqual([`${name(0)} rest 3 EL`, `${name(1)} list`]);
    expect(run(['Die Hälfte der Butter schmelzen.', 'Die restliche Butter unterheben.'])).toEqual([`${name(2)} rest 125 g`]);
    // without an earlier amount the rest is everything
    expect(run(['Das restliche Olivenöl erhitzen.'])).toEqual([`${name(0)} list`]);
    // an earlier step that took an unknown part
    expect(run(['Etwas Olivenöl erhitzen.', '2 EL Olivenöl dazu.', 'Das restliche Olivenöl dazu.'])).toEqual([`${name(0)} rest 3 EL`]);
    // mixed hints in one step: everything
    expect(run(['2 EL Olivenöl erhitzen, später das restliche Olivenöl dazu.'])).toEqual([`${name(0)} list`]);
  });

  it('reads English steps', () => {
    const en = ['5 tbsp olive oil', '250 g butter'].map((l) => buildIngredient(l, catalog, { language: 'en' }));
    expect(run(['Heat 2 tbsp of the olive oil in a pan.'], 0, en)).toEqual([`${en[0]!.ingredientId} step 2 EL`]);
    expect(run(['Melt half of the butter.'], 0, en)).toEqual([`${en[1]!.ingredientId} half 125 g`]);
  });
});

describe('scaleStepText', () => {
  const scale = (step: string, factor: number) => {
    const { spans } = stepIngredientAmounts([step], 0, ings, lookup);
    return scaleStepText(step, spans, factor, formatAmount);
  };

  it('scales only ingredient amounts', () => {
    expect(scale('2 EL Olivenöl erhitzen und 2 Minuten bei 200 °C braten.', 2)).toBe('4 EL Olivenöl erhitzen und 2 Minuten bei 200 °C braten.');
    expect(scale('1–2 EL Olivenöl und 2 Zwiebeln', 1.5)).toBe('1 ½–3 EL Olivenöl und 3 Zwiebeln');
    expect(scale('Die Butter (100 g) schmelzen.', 0.5)).toBe('Die Butter (50 g) schmelzen.');
    expect(scale('2 EL Olivenöl erhitzen.', 1)).toBe('2 EL Olivenöl erhitzen.');
  });
});
