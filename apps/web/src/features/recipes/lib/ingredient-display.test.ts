import { describe, expect, it } from 'vitest';
import { IngredientCatalog, buildIngredient, germanIngredientName, type Ingredient, type RecipeIngredient } from '@recip/shared';
import baseData from '../../../../../../packages/shared/data/ingredients.base.json';
import { displayIngredient, displayScaledStep, displayScaledSteps, displayStepIngredients, groupIngredients, scaleFactor } from './ingredient-display';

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

describe('salt, pepper, oil and water the list lacks (F48)', () => {
  const list: RecipeIngredient[] = [{ raw: '50 g Nüsse', name: 'Nüsse', amount: 50, unit: 'g' }];
  const none = () => undefined;
  it('shows them last, by name or with the amount from the step, scaled', () => {
    const d = displayStepIngredients(['Gehackte Nüsse und Salz dazugeben.'], 0, 'de', list, 1, none);
    expect(d.map((x) => [x.name, x.quantity, x.total])).toEqual([
      ['Nüsse', '50 g', undefined],
      ['Salz', '', undefined],
    ]);
    const oil = displayStepIngredients(['2 EL Öl erhitzen.'], 0, 'de', list, 2, none);
    expect(oil.map((x) => [x.name, x.quantity, x.total, x.source])).toEqual([['Öl', '4 EL', undefined, 'implied']]);
    expect(displayScaledStep('2 EL Öl erhitzen.', 'de', list, 2, none)).toBe('4 EL Öl erhitzen.');
  });
  it('names them in German for English recipes when "Zutaten auf Deutsch" is on', () => {
    const en: RecipeIngredient[] = [{ raw: '50 g walnuts', name: 'walnuts', amount: 50, unit: 'g' }];
    const step = ['Add the walnuts and season with salt and pepper.'];
    expect(displayStepIngredients(step, 0, 'en', en, 1, none).map((x) => x.name)).toEqual(['walnuts', 'salt', 'pepper']);
    const rename = (ing: RecipeIngredient) => (ing.name === 'walnuts' ? 'Walnüsse' : undefined);
    expect(displayStepIngredients(step, 0, 'en', en, 1, none, rename).map((x) => x.name)).toEqual(['Walnüsse', 'Salz', 'Pfeffer']);
  });
});

describe('sections and vague amounts (F65, F67)', () => {
  const list: RecipeIngredient[] = [
    { raw: '250 g Mehl', name: 'Mehl', amount: 250, unit: 'g', group: 'Für den Teig' },
    { raw: '4 EL Öl', name: 'Öl', amount: 4, unit: 'EL', group: 'Für den Teig' },
    { raw: '3 EL Essig', name: 'Essig', amount: 3, unit: 'EL', group: 'Für das Dressing' },
    { raw: '5 EL Öl', name: 'Öl', amount: 5, unit: 'EL', group: 'Für das Dressing' },
  ];
  const none = () => undefined;
  const show = (steps: string[], factor = 1) => displayStepIngredients(steps, steps.length - 1, 'de', list, factor, none).map((x) => [x.name, x.quantity, x.total, x.section]);
  it('names the section only when both lines are shown', () => {
    expect(show(['Öl abmessen.'], 2)).toEqual([['Öl', '8 EL', undefined, 'Für den Teig'], ['Öl', '10 EL', undefined, 'Für das Dressing']]);
    expect(show(['Essig mit 2 EL Öl verrühren.'], 2)).toEqual([['Essig', '6 EL', undefined, undefined], ['Öl', '4 EL', '10 EL', undefined]]);
    // unclear which oil: the amount of the step, without "von …"
    expect(show(['2 EL Öl abmessen.'], 2)).toEqual([['Öl', '4 EL', undefined, undefined]]);
  });
  it('scales the text with the same choice, step by step and all at once', () => {
    const steps = ['Essig bereitstellen.', '2 EL Öl einrühren.'];
    expect(displayScaledStep(steps[1]!, 'de', list, 2, none)).toBe('4 EL Öl einrühren.');
    expect(displayScaledSteps(steps, 'de', list, 2, none)).toEqual(['Essig bereitstellen.', '4 EL Öl einrühren.']);
    expect(displayScaledSteps(steps, 'de', list, 1, none)).toEqual(steps);
  });
  it('shows no amount for "etwas Öl"', () => {
    expect(show(['Essig mit etwas Öl verrühren.'])).toEqual([['Essig', '3 EL', undefined, undefined], ['Öl', '', undefined, undefined]]);
  });
});

describe('names follow the scaled number (F70, decision 283)', () => {
  const catalog = new IngredientCatalog(baseData as Ingredient[]);
  const lookup = (id: string) => catalog.get(id);
  const build = (lines: string[]) => lines.map((l) => buildIngredient(l, catalog));
  const words = { lookup, language: 'de' as const };
  const list = build(['1 Zwiebel', '2 Eier', '3 Möhren', '1 Dose Tomaten', '1 Pomelo', '2 EL Öl', 'Salz']);
  const shown = (factor: number, items = list) => items.map((i) => { const d = displayIngredient(i, factor, undefined, words); return `${d.quantity} ${d.name}`.trim(); });

  it('in the ingredient list', () => {
    expect(shown(2)).toEqual(['2 Zwiebeln', '4 Eier', '6 Möhren', '2 Dosen Tomaten', '2 Pomelo', '4 EL Öl', 'Salz']);
    expect(shown(0.5)).toEqual(['½ Zwiebel', '1 Ei', '1 ½ Möhren', '½ Dose Tomaten', '½ Pomelo', '1 EL Öl', 'Salz']);
  });

  it('changes nothing with unchanged servings, and nothing without the word source (shopping sheet)', () => {
    const odd: RecipeIngredient[] = build(['1 Zwiebeln', '2 Ei']);
    expect(shown(1, odd)).toEqual(['1 Zwiebeln', '2 Ei']);
    expect(list.map((i) => displayIngredient(i, 2).name)).toEqual(list.map((i) => i.name));
    expect(displayIngredient(list[0]!, 2).name).toBe('Zwiebel');
  });

  it('under "Dafür brauchst du" by the amount shown there, like the step text', () => {
    const steps = ['1 Möhre reiben und mit 2 Eiern verrühren.', '1 Zwiebel würfeln, die restlichen Möhren zugeben, mit etwas Öl und Salz braten.'];
    const box = (i: number, factor: number) =>
      displayStepIngredients(steps, i, 'de', list, factor, lookup).map((d) => `${d.quantity} ${d.name}${d.total ? ` von ${d.total}` : ''}`.trim());
    expect(box(0, 2).sort()).toEqual(['2 Möhren von 6', '4 Eier']);
    expect(displayScaledStep(steps[0]!, 'de', list, 2, lookup)).toBe('2 Möhren reiben und mit 4 Eiern verrühren.');
    expect(box(0, 0.5).sort()).toEqual(['1 Ei', '½ Möhre von 1 ½']);
    expect(displayScaledStep(steps[0]!, 'de', list, 0.5, lookup)).toBe('½ Möhre reiben und mit 1 Ei verrühren.');
    expect(box(1, 0.5)).toEqual(['½ Zwiebel', '1 Möhre von 1 ½', 'Öl', 'Salz']);
    // unchanged servings: the name of the list, as before
    expect(box(0, 1).sort()).toEqual(['1 Möhren von 3', '2 Eier']);
  });

  it('German names of English recipes', () => {
    const english = build(['1 onion', '2 eggs', '2 apples', '1 clove garlic']);
    const names = (factor: number) => english.map((i) => displayIngredient(i, factor, (x) => germanIngredientName(x, catalog), { lookup, language: 'en' }).name);
    expect(names(1)).toEqual(english.map((i) => germanIngredientName(i, catalog) ?? i.name));
    expect(names(2).slice(0, 3)).toEqual(['Zwiebeln', 'Eier', 'Äpfel']);
    expect(names(0.5).slice(0, 3)).toEqual(['Zwiebel', 'Ei', 'Apfel']);
    expect(names(2)[3]).toBe(names(1)[3]);
    // names left in English
    expect(displayIngredient(english[0]!, 2, undefined, { lookup, language: 'en' }).name).toBe('onions');
  });
});
