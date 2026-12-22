import { describe, expect, it } from 'vitest';
import { IngredientCatalog, buildIngredient, carryOverIngredients, draftFromImported, splitCombinedLine, cuisines, type Ingredient } from '../src';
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

describe('amountUncertain', () => {
  const cat = catalog;
  it('is set from the imported line and only when there is an amount', () => {
    expect(buildIngredient('½ Gurke', cat, { amountUncertain: true }).amountUncertain).toBe(true);
    expect(buildIngredient('Salz', cat, { amountUncertain: true }).amountUncertain).toBeUndefined();
    expect(buildIngredient('½ Gurke', cat).amountUncertain).toBeUndefined();
  });

  it('survives re-parsing of an unchanged line and is dropped when the line changes', () => {
    const prev = [{ ...buildIngredient('1 ½ Möhren', cat, { amountUncertain: true }), futureField: 'x' }, buildIngredient('½ TL Salz', cat, { amountUncertain: true })];
    const next = carryOverIngredients([buildIngredient('1 ½ Möhren', cat), buildIngredient('¼ TL Salz', cat)], prev);
    expect(next[0]!.amountUncertain).toBe(true);
    expect((next[0] as unknown as Record<string, unknown>).futureField).toBe('x');
    expect(next[1]!.amountUncertain).toBeUndefined();
  });
});

describe('carryOverIngredients: a recipe saved before a parser fix (F68, decision 281)', () => {
  it('takes name, note and ingredient of the new reading for an unchanged line', () => {
    const cat = catalog;
    const raw = '3 kleine, feste Tomaten';
    const prev = [{ raw, name: 'kleine', amount: 3, note: 'feste Tomaten' }];
    expect(carryOverIngredients([buildIngredient(raw, cat)], prev)).toEqual([buildIngredient(raw, cat)]);
    expect(buildIngredient(raw, cat).name).toBe('feste Tomaten');
  });
});

describe('carryOverIngredients: assignment by hand (decision 230)', () => {
  const cat = catalog;
  const manual = (line: string, ingredientId: string) => ({ ...buildIngredient(line, cat), ingredientId, ingredientIdManual: true });

  it('keeps a hand-made assignment while the line is unchanged, even against an exact catalog name', () => {
    const auto = buildIngredient('200 g Champignons', cat);
    expect(auto.ingredientId).toBe('mushroom');
    const prev = [manual('200 g Champignons', 'oyster-mushroom'), buildIngredient('1 Zwiebel', cat)];
    const next = carryOverIngredients([buildIngredient('200 g Champignons', cat), buildIngredient('1 Zwiebel', cat)], prev);
    expect(next[0]).toMatchObject({ raw: '200 g Champignons', ingredientId: 'oyster-mushroom', ingredientIdManual: true, amount: 200 });
    expect(next[1]!.ingredientIdManual).toBeUndefined();
  });

  it('drops the assignment when the line changes', () => {
    const next = carryOverIngredients([buildIngredient('250 g Champignons', cat)], [manual('200 g Champignons', 'oyster-mushroom')]);
    expect(next[0]!.ingredientId).toBe('mushroom');
    expect(next[0]!.ingredientIdManual).toBeUndefined();
  });

  it('does not take over the flag without an id', () => {
    const prev = [{ ...buildIngredient('1 Prise Wuselkraut', cat), ingredientIdManual: true }];
    const next = carryOverIngredients([buildIngredient('1 Prise Wuselkraut', cat)], prev);
    expect(next[0]!.ingredientId).toBeUndefined();
    expect(next[0]!.ingredientIdManual).toBeUndefined();
  });
});

describe('draftFromImported with guessed amounts', () => {
  it('keeps the flag of imported lines', () => {
    const d = draftFromImported(
      { title: 'Test', ingredients: [{ text: '½ Zitrone', amountUncertain: true }, { text: '200 g Reis' }], steps: [], extractor: 'ocr' },
      { catalog, cuisineIds: cuisines.map((c) => c.id) },
    );
    expect(d.ingredients.map((i) => i.amountUncertain)).toEqual([true, undefined]);
  });
});

describe('draftFromImported: ingredient groups (decision 226)', () => {
  const ctx = { catalog, cuisineIds: cuisines.map((c) => c.id) };
  it('turns heading lines of any source into groups and drops generic headings', () => {
    // invented lines like a web page delivers them in recipeIngredient
    const d = draftFromImported(
      {
        title: 'Erfundener Apfelkuchen',
        extractor: 'json-ld',
        ingredients: [
          { text: 'Zutaten für 12 Stücke:' },
          { text: 'Für den Teig:' },
          { text: '200 g Mehl' },
          { text: '100 g Butter' },
          { text: 'Für den Belag:' },
          { text: '3 Äpfel' },
        ],
        steps: ['Alles backen.'],
      },
      ctx,
    );
    expect(d.ingredients.map((i) => i.raw)).toEqual(['200 g Mehl', '100 g Butter', '3 Äpfel']);
    expect(d.ingredients.map((i) => i.group)).toEqual(['Für den Teig', 'Für den Teig', 'Für den Belag']);
    expect(d.ingredientGroups).toEqual(['Für den Teig', 'Für den Belag']);
  });
  it('keeps lines with a colon inside and groups the source already gave', () => {
    const d = draftFromImported(
      {
        title: 'Erfundener Salat',
        extractor: 'test',
        ingredients: [{ text: 'Zum Bestreuen: Sesam' }, { text: '1 Gurke', group: 'Salat' }],
        steps: ['Mischen.'],
      },
      ctx,
    );
    expect(d.ingredients).toHaveLength(2);
    expect(d.ingredients[1]!.group).toBe('Salat');
    expect(d.ingredients[0]!.group).toBeUndefined();
  });
});

