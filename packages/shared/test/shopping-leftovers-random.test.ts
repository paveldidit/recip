import { describe, expect, it } from 'vitest';
import {
  IngredientCatalog,
  aggregateShopping,
  groupShoppingRows,
  parseShoppingEntry,
  matchShoppingText,
  splitShoppingInput,
  pickRandom,
  rankLeftovers,
  type Ingredient,
  type Recipe,
  type RecipeIngredient,
  type ShoppingItem,
} from '../src';

let n = 0;
const item = (p: Partial<ShoppingItem> & { text: string }): ShoppingItem =>
  ({ id: `i${++n}`, checked: false, updatedAt: '', updatedBy: 'd', ...p }) as ShoppingItem;

describe('aggregateShopping', () => {
  it('adds a plain number and "Stk." of the same ingredient (decision 262)', () => {
    const three = item({ text: 'Eier', ingredientId: 'egg', amount: 3, unit: 'Stk', recipeIds: ['a'] });
    const one = item({ text: 'Ei', ingredientId: 'egg', amount: 1, recipeIds: ['b'] });
    for (const list of [[three, one], [one, three]]) {
      const rows = aggregateShopping(list);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ text: 'Eier', amount: 4 });
      expect(rows[0]!.unit).toBeUndefined();
      expect(rows[0]!.recipeIds).toHaveLength(2);
    }
    // both with "Stk." keep it; other units stay apart
    expect(aggregateShopping([three, item({ ...three, id: 'x2' })])[0]).toMatchObject({ amount: 6, unit: 'Stk' });
    const garlic = { text: 'Knoblauch', ingredientId: 'garlic', amount: 1 };
    expect(aggregateShopping([item(garlic), item({ ...garlic, unit: 'Knolle' }), item({ ...garlic, unit: 'g' })])).toHaveLength(3);
  });

  it('sums the same ingredient with the same unit', () => {
    const rows = aggregateShopping([
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 200, unit: 'g' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 100, unit: 'g' }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 300, unit: 'g' });
    expect(rows[0]!.itemIds).toHaveLength(2);
  });

  it('keeps ranges and sums lower and upper values separately (decision 109)', () => {
    const one = aggregateShopping([item({ text: 'Eier', ingredientId: 'egg', amount: 2, amountMax: 3, unit: 'Stk' })]);
    expect(one[0]).toMatchObject({ amount: 2, amountMax: 3 });
    const rows = aggregateShopping([
      item({ text: 'Eier', ingredientId: 'egg', amount: 2, amountMax: 3, unit: 'Stk' }),
      item({ text: 'Eier', ingredientId: 'egg', amount: 1, unit: 'Stk' }),
    ]);
    expect(rows[0]).toMatchObject({ amount: 3, amountMax: 4 });
    const mass = aggregateShopping([
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 800, amountMax: 900, unit: 'g' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 0.5, unit: 'kg' }),
    ]);
    expect(mass[0]).toMatchObject({ amount: 1.3, amountMax: 1.4, unit: 'kg' });
    const plain = aggregateShopping([item({ text: 'Mehl', ingredientId: 'mehl', amount: 200, unit: 'g' }), item({ text: 'Mehl', ingredientId: 'mehl', amount: 100, unit: 'g' })]);
    expect(plain[0]!.amountMax).toBeUndefined();
  });

  it('normalises g/kg and ml/l', () => {
    const [kg] = aggregateShopping([
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 0.5, unit: 'kg' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 700, unit: 'g' }),
    ]);
    expect(kg).toMatchObject({ amount: 1.2, unit: 'kg' });
    const [l] = aggregateShopping([
      item({ text: 'Milch', ingredientId: 'milch', amount: 600, unit: 'ml' }),
      item({ text: 'Milch', ingredientId: 'milch', amount: 600, unit: 'ml' }),
    ]);
    expect(l).toMatchObject({ amount: 1.2, unit: 'l' });
  });

  it('does not combine incompatible units (EL vs g)', () => {
    const rows = aggregateShopping([
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 2, unit: 'EL' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 100, unit: 'g' }),
    ]);
    expect(rows).toHaveLength(2);
  });

  it('keeps checked and unchecked apart, in the order of their records (decision 256)', () => {
    const rows = aggregateShopping([
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 100, unit: 'g', checked: true }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 100, unit: 'g' }),
      item({ text: 'Salz', ingredientId: 'salz' }),
    ]);
    expect(rows.map((r) => r.checked)).toEqual([true, false, false]);
    expect(rows).toHaveLength(3);
  });

  it('groups free text case- and umlaut-insensitively', () => {
    const rows = aggregateShopping([item({ text: 'Spülmittel' }), item({ text: 'spuelmittel' }), item({ text: 'SPÜLMITTEL' })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.itemIds).toHaveLength(3);
  });

  it('unions recipeIds and skips tombstones', () => {
    const rows = aggregateShopping([
      item({ text: 'Zwiebel', ingredientId: 'zwiebel', amount: 1, recipeIds: ['a', 'b'] }),
      item({ text: 'Zwiebel', ingredientId: 'zwiebel', amount: 2, recipeIds: ['b', 'c'] }),
      item({ text: 'Zwiebel', ingredientId: 'zwiebel', amount: 5, deleted: true }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 3, recipeIds: ['a', 'b', 'c'] });
  });
});

const ings: Ingredient[] = [
  { id: 'zucchini', name: 'Zucchini', synonyms: ['zucchinis'], category: 'veg', diet: 'vegan', isStaple: false },
  { id: 'feta', name: 'Feta', synonyms: [], category: 'dairy', diet: 'vegetarian', isStaple: false },
  { id: 'zwiebel', name: 'Zwiebel', synonyms: ['zwiebeln'], category: 'veg', diet: 'vegan', isStaple: false },
  { id: 'sahne', name: 'Sahne', synonyms: [], category: 'dairy', diet: 'vegetarian', isStaple: false },
  { id: 'salz', name: 'Salz', synonyms: [], category: 'spice', diet: 'vegan', isStaple: true },
  { id: 'mehl', name: 'Mehl', synonyms: [], category: 'baking', diet: 'vegan', isStaple: false, densityGPerMl: 0.55 },
  { id: 'potato', name: 'Kartoffel', synonyms: ['kartoffeln'], category: 'vegetables', diet: 'vegan', isStaple: false },
  { id: 'cilantro', name: 'Koriander', synonyms: [], category: 'herbs', diet: 'vegan', isStaple: false },
  { id: 'egg', name: 'Ei', synonyms: ['eier'], category: 'dairy', diet: 'vegetarian', isStaple: false },
];
const catalog = new IngredientCatalog(ings);

describe('splitShoppingInput', () => {
  it('splits at commas, semicolons, line breaks and "und" (U7)', () => {
    expect(splitShoppingInput('milch, brot und eier')).toEqual(['milch', 'brot', 'eier']);
    expect(splitShoppingInput('Salz und Pfeffer; Spülmittel\nÄpfel')).toEqual(['Salz', 'Pfeffer', 'Spülmittel', 'Äpfel']);
    expect(splitShoppingInput('Hundefutter')).toEqual(['Hundefutter']);
  });
  it('keeps a decimal comma and drops empty parts', () => {
    expect(splitShoppingInput('1,5 kg Mehl, ')).toEqual(['1,5 kg Mehl']);
    expect(splitShoppingInput(' , ')).toEqual([]);
  });
});

describe('matchShoppingText', () => {
  it('finds clear matches only, also with size words and notes (decision 242)', () => {
    expect(matchShoppingText('große Kartoffeln', catalog)).toBe('potato');
    expect(matchShoppingText('Mehl, gesiebt', catalog)).toBe('mehl');
    expect(matchShoppingText('Spülmittel', catalog)).toBeUndefined();
    expect(matchShoppingText('  ', catalog)).toBeUndefined();
  });
});

describe('parseShoppingEntry', () => {
  it('parses amount, unit and matches the catalog', () => {
    expect(parseShoppingEntry('200 g Mehl', catalog)).toEqual({ text: 'Mehl', ingredientId: 'mehl', amount: 200, unit: 'g' });
    expect(parseShoppingEntry('2 Zwiebeln', catalog)).toEqual({ text: 'Zwiebeln', ingredientId: 'zwiebel', amount: 2 });
  });
  it('keeps the typed text and links only clear catalog matches (U7)', () => {
    expect(parseShoppingEntry('nudeln n bisschen salz', catalog)).toEqual({ text: 'nudeln n bisschen salz' });
    expect(parseShoppingEntry('sahne', catalog)).toEqual({ text: 'sahne', ingredientId: 'sahne' });
    expect(parseShoppingEntry('Milch (bio)', catalog)?.text).toBe('Milch (bio)');
  });
  it('keeps free entries and converts imperial units', () => {
    expect(parseShoppingEntry('Spülmittel', catalog)).toEqual({ text: 'Spülmittel' });
    expect(parseShoppingEntry('1 lb Mehl', catalog)).toMatchObject({ ingredientId: 'mehl', unit: 'g' });
    expect(parseShoppingEntry('   ', catalog)).toBeUndefined();
  });
  it('keeps size words before the name in the text (decision 243)', () => {
    expect(parseShoppingEntry('4 große Kartoffeln', catalog)).toEqual({ text: 'große Kartoffeln', ingredientId: 'potato', amount: 4 });
    expect(parseShoppingEntry('2 kleine Zwiebeln', catalog)).toEqual({ text: 'kleine Zwiebeln', ingredientId: 'zwiebel', amount: 2 });
    expect(parseShoppingEntry('3 große Kartoffeln, festkochend', catalog)?.text).toBe('große Kartoffeln, festkochend');
  });
  it('keeps a range of sizes and an adjective list as typed (F68, decision 281)', () => {
    expect(parseShoppingEntry('4 mittelgroße bis große festkochende Kartoffeln', catalog)?.text).toBe('mittelgroße bis große festkochende Kartoffeln');
    expect(parseShoppingEntry('2 kleine bis mittelgroße Zwiebeln', catalog)).toEqual({ text: 'kleine bis mittelgroße Zwiebeln', ingredientId: 'zwiebel', amount: 2 });
    expect(parseShoppingEntry('2 mittlere Zwiebeln', catalog)?.text).toBe('mittlere Zwiebeln');
    expect(parseShoppingEntry('3 kleine, feste Tomaten, gewürfelt', catalog)?.text).toBe('kleine, feste Tomaten, gewürfelt');
  });
  it('keeps other notes and size words before a unit as before (decisions 73, 203)', () => {
    expect(parseShoppingEntry('1 kl. Bund Koriander', catalog)).toEqual({ text: 'Koriander, klein', ingredientId: 'cilantro', amount: 1, unit: 'Bund' });
    expect(parseShoppingEntry('200 g Mehl, gesiebt', catalog)).toEqual({ text: 'Mehl, gesiebt', ingredientId: 'mehl', amount: 200, unit: 'g' });
  });
  it('keeps a range (decision 243)', () => {
    expect(parseShoppingEntry('2–3 Eier', catalog)).toEqual({ text: 'Eier', ingredientId: 'egg', amount: 2, amountMax: 3 });
  });
  it('honours a picked suggestion', () => {
    expect(parseShoppingEntry('3 fe', catalog, 'feta')).toMatchObject({ text: 'Feta', ingredientId: 'feta', amount: 3 });
  });
});

const ri = (ingredientId: string | undefined, extra: Partial<RecipeIngredient> = {}): RecipeIngredient => ({
  raw: ingredientId ?? 'x',
  ...(ingredientId ? { ingredientId } : {}),
  ...extra,
});
const recipe = (id: string, title: string, ingredients: RecipeIngredient[]): Recipe =>
  ({ id, title, ingredients, servings: 2, steps: [], diet: 'vegan', temperature: 'hot', tags: [], language: 'de' }) as unknown as Recipe;

describe('rankLeftovers', () => {
  const lookup = (id: string) => catalog.get(id);
  const rs = [
    recipe('a', 'Zucchini-Feta', [ri('zucchini'), ri('feta'), ri('salz')]),
    recipe('b', 'Zucchinipfanne', [ri('zucchini'), ri('zwiebel'), ri('sahne')]),
    recipe('c', 'Nur Zucchini', [ri('zucchini')]),
    recipe('d', 'Ohne', [ri('mehl')]),
  ];

  it('ranks by used share first, then fewer missing; drops unrelated', () => {
    const res = rankLeftovers(rs, { mustUse: ['zucchini', 'feta'] }, lookup);
    expect(res.map((r) => r.recipe.id)).toEqual(['a', 'c', 'b']);
    expect(res[0]!.coverage).toBe(1);
    expect(res.find((r) => r.recipe.id === 'd')).toBeUndefined();
  });

  it('ignores staples, optional ingredients and available ones as missing', () => {
    const r = rankLeftovers(
      [recipe('x', 'X', [ri('zucchini'), ri('salz'), ri('sahne', { optional: true }), ri('zwiebel')])],
      { mustUse: ['zucchini'], available: ['zwiebel'] },
      lookup,
    );
    expect(r[0]!.missing).toEqual([]);
    expect(r[0]!.used).toEqual(['zucchini']);
  });

  it('lists missing ingredients and counts unmatched lines slightly', () => {
    const [r] = rankLeftovers([recipe('x', 'X', [ri('zucchini'), ri('zwiebel'), ri('sahne'), ri(undefined)])], { mustUse: ['zucchini'] }, lookup);
    expect(r!.missing).toEqual(['zwiebel', 'sahne']);
    expect(r!.unmatched).toBe(1);
  });

  it('lets family members stand in for each other (Hähnchen ↔ Hähnchenbrust)', () => {
    const [r] = rankLeftovers(
      [recipe('h', 'Hähnchen-Curry', [ri('chicken-breast'), ri('chicken-thigh'), ri('red-onion')])],
      { mustUse: ['chicken-whole', 'onion'] },
      lookup,
    );
    expect(r!.used).toEqual(['chicken-breast', 'chicken-thigh', 'red-onion']);
    expect(r!.missing).toEqual([]);
    expect(r!.coverage).toBe(1);
  });

  it('breaks ties alphabetically and returns nothing for empty input', () => {
    const res = rankLeftovers([recipe('1', 'Beta', [ri('feta')]), recipe('2', 'Alpha', [ri('feta')])], { mustUse: ['feta'] }, lookup);
    expect(res.map((r) => r.recipe.title)).toEqual(['Alpha', 'Beta']);
    expect(rankLeftovers(rs, { mustUse: [] }, lookup)).toEqual([]);
  });
});

describe('pickRandom', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('never repeats the excluded id', () => {
    for (let i = 0; i < 200; i++) expect(pickRandom(items, { excludeId: 'b' })!.id).not.toBe('b');
  });
  it('returns the only item even when excluded, and undefined for empty', () => {
    expect(pickRandom([{ id: 'a' }], { excludeId: 'a' })!.id).toBe('a');
    expect(pickRandom([], {})).toBeUndefined();
  });
  it('weights long-not-cooked recipes higher', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    const pool = [{ id: 'recent', lastCookedAt: '2026-05-31T00:00:00Z' }, { id: 'never' }];
    // weights: recent ~1.017, never 2 -> "never" owns the upper ~66% of the range
    expect(pickRandom(pool, { preferLongNotCooked: true, now, random: () => 0.2 })!.id).toBe('recent');
    expect(pickRandom(pool, { preferLongNotCooked: true, now, random: () => 0.5 })!.id).toBe('never');
    expect(pickRandom(pool, { preferLongNotCooked: false, now, random: () => 0.6 })!.id).toBe('never');
    expect(pickRandom(pool, { preferLongNotCooked: false, now, random: () => 0.4 })!.id).toBe('recent');
  });
});

describe('groupShoppingRows', () => {
  const item = (id: string, text: string, ingredientId: string | undefined, checked = false) =>
    ({ id, text, checked, updatedAt: '1', ...(ingredientId ? { ingredientId } : {}) }) as Parameters<typeof aggregateShopping>[0][number];
  const cats: Record<string, string> = { onion: 'vegetables', milk: 'dairy', apple: 'fruit' };
  const rows = aggregateShopping([
    item('1', 'Milch', 'milk'),
    item('2', 'Spülmittel', undefined),
    item('3', 'Zwiebel', 'onion'),
    item('4', 'Apfel', 'apple', true),
  ]);

  it('orders open rows by supermarket category, unknown ones under "other", checked ones last', () => {
    const groups = groupShoppingRows(rows, (id) => cats[id]);
    expect(groups.map((g) => [g.id, g.rows.map((r) => r.text)])).toEqual([
      ['vegetables', ['Zwiebel']],
      ['dairy', ['Milch']],
      ['other', ['Spülmittel']],
      ['done', ['Apfel']],
    ]);
  });

  it('keeps a row that was just ticked in its category', () => {
    const groups = groupShoppingRows(rows, (id) => cats[id], new Set(['4']));
    expect(groups.map((g) => g.id)).toEqual(['vegetables', 'fruit', 'dairy', 'other']);
  });

  it('keeps several ticked rows in place until the pause, then all are counted under "done" (decision 233)', () => {
    const ticked = aggregateShopping([
      item('1', 'Milch', 'milk', true),
      item('2', 'Spülmittel', undefined, true),
      item('3', 'Zwiebel', 'onion', true),
      item('5', 'Lauch', 'onion'),
    ]);
    const pinned = groupShoppingRows(ticked, (id) => cats[id], new Set(['1', '2', '3']));
    expect(pinned.map((g) => [g.id, g.rows.length])).toEqual([
      ['vegetables', 2],
      ['dairy', 1],
      ['other', 1],
    ]);
    const settled = groupShoppingRows(ticked, (id) => cats[id]);
    expect(settled.map((g) => [g.id, g.rows.length])).toEqual([
      ['vegetables', 1],
      ['done', 3],
    ]);
  });
});
