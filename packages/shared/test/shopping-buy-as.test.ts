import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import {
  IngredientCatalog,
  aggregateShopping,
  filterByStoreTab,
  groupShoppingRows,
  parseShoppingEntry,
  resolveBuyAs,
  type Ingredient,
  type IngredientCustom,
  type ShoppingItem,
  type ShoppingRow,
} from '../src';

const base = baseData as Ingredient[];
const catalog = new IngredientCatalog(base);
const custom = (c: Partial<IngredientCustom> & { id: string }) => new IngredientCatalog(base, [{ updatedAt: '1', updatedBy: 'd', ...c } as IngredientCustom]);

let n = 0;
const item = (p: Partial<ShoppingItem> & { text: string }): ShoppingItem =>
  ({ id: `i${++n}`, checked: false, updatedAt: '', updatedBy: 'd', ...p }) as ShoppingItem;
const juice = (amount?: number, unit = 'EL', p: Partial<ShoppingItem> = {}) =>
  item({ text: 'Zitronensaft', ingredientId: 'lemon-juice', ...(amount !== undefined ? { amount, unit } : {}), ...p });
const zest = (amount?: number, unit = 'TL', p: Partial<ShoppingItem> = {}) =>
  item({ text: 'Zitronenschale', ingredientId: 'lemon-zest', ...(amount !== undefined ? { amount, unit } : {}), ...p });
const lemons = (amount: number, p: Partial<ShoppingItem> = {}) => item({ text: 'Zitronen', ingredientId: 'lemon', amount, ...p });
const label = (r: ShoppingRow) => `${r.amount ?? ''} ${r.text}`.trim();
const labels = (rows: ShoppingRow[]) => rows.map(label);
const agg = (items: ShoppingItem[], c: IngredientCatalog = catalog) => aggregateShopping(items, c);

describe('"Einkaufen als" in the catalog (decision 253)', () => {
  it('has the presets, lime zest is new, orange juice stays as it is', () => {
    expect(resolveBuyAs('lemon-juice', catalog)).toMatchObject({ product: { id: 'lemon' }, part: 'juice', perPiece: { amount: 45, unit: 'ml' }, organic: false });
    expect(resolveBuyAs('lime-juice', catalog)).toMatchObject({ product: { id: 'lime' }, perPiece: { amount: 30, unit: 'ml' } });
    for (const [id, product] of [['lemon-zest', 'lemon'], ['lime-zest', 'lime'], ['orange-zest', 'orange']] as const)
      expect(resolveBuyAs(id, catalog)).toMatchObject({ product: { id: product }, part: 'zest', perPiece: { amount: 1, unit: 'EL' }, organic: true });
    expect(resolveBuyAs('egg-yolk', catalog)).toMatchObject({ product: { id: 'egg' }, part: 'yolk', perPiece: { amount: 1 } });
    expect(resolveBuyAs('egg-white', catalog)).toMatchObject({ product: { id: 'egg' }, part: 'white' });
    expect(resolveBuyAs('orange-juice', catalog)).toBeUndefined();
    expect(catalog.match('Limettenschale')?.ingredient.id).toBe('lime-zest');
    expect(catalog.match('Bio-Limetten')?.ingredient.id).toBe('lime');
  });

  it('"Wie im Rezept" (false) switches a preset off; an own value wins', () => {
    expect(resolveBuyAs('lemon-juice', custom({ id: 'lemon-juice', buyAs: false }))).toBeUndefined();
    const own = custom({ id: 'lemon-juice', buyAs: { id: 'lemon', part: 'juice', perPiece: { amount: 30, unit: 'ml' } } });
    expect(resolveBuyAs('lemon-juice', own)?.perPiece).toEqual({ amount: 30, unit: 'ml' });
  });

  it('ignores chains, circles and unknown products', () => {
    expect(resolveBuyAs('lemon-juice', custom({ id: 'lemon', buyAs: { id: 'lime', part: 'whole' } }))).toBeUndefined();
    expect(resolveBuyAs('lemon', custom({ id: 'lemon', buyAs: { id: 'lemon', part: 'whole' } }))).toBeUndefined();
    expect(resolveBuyAs('lemon-juice', custom({ id: 'lemon-juice', buyAs: { id: 'nope', part: 'juice' } }))).toBeUndefined();
  });
});

describe('shopping list buys parts as pieces (decision 253)', () => {
  it('rounds only at the end: 2 EL + 1 EL juice = 1 lemon; 4 EL = 2', () => {
    const rows = agg([juice(2, 'EL', { recipeIds: ['r1'] }), juice(1, 'EL', { recipeIds: ['r2'] })]);
    expect(labels(rows)).toEqual(['1 Zitrone']);
    expect(rows[0]).toMatchObject({ ingredientId: 'lemon', recipeIds: ['r1', 'r2'], buyAs: { organic: false, parts: [{ part: 'juice', label: 'Saft', amount: 3, unit: 'EL' }] } });
    expect(rows[0]!.itemIds).toHaveLength(2);
    expect(labels(agg([juice(4)]))).toEqual(['2 Zitronen']);
  });

  it('juice and zest from two recipes come from the same lemon (organic for the zest)', () => {
    const rows = agg([juice(2, 'EL', { recipeIds: ['r1'] }), zest(1, 'TL', { recipeIds: ['r2'] })]);
    expect(labels(rows)).toEqual(['1 Bio-Zitrone']);
    expect(rows[0]!.buyAs?.parts.map((p) => p.label)).toEqual(['Schale', 'Saft']);
    expect(rows[0]!.buyAs?.parts[1]).toMatchObject({ amount: 2, unit: 'EL' });
    expect(rows[0]!.buyAs?.parts[0]?.amount).toBeUndefined(); // zest without amount
  });

  it('adds whole pieces: 1 lemon + 2 EL juice = 2; whole lemons with a weight stay apart', () => {
    expect(labels(agg([lemons(1), juice(2)]))).toEqual(['2 Zitronen']);
    expect(agg([lemons(1), juice(2)])[0]!.buyAs).toMatchObject({ whole: 1 });
    const rows = agg([item({ text: 'Zitronen', ingredientId: 'lemon', amount: 500, unit: 'g' }), juice(2)]);
    expect(labels(rows)).toEqual(['500 Zitronen', '1 Zitrone']);
    expect(rows[0]).toMatchObject({ unit: 'g' });
    // without parts whole lemons stay a normal row
    expect(agg([lemons(3)])[0]!.buyAs).toBeUndefined();
  });

  it('eggs: 2 yolks + 1 white = 2; 3 eggs + 2 yolks = 5', () => {
    const yolk = (a: number) => item({ text: 'Eigelb', ingredientId: 'egg-yolk', amount: a });
    const white = (a: number) => item({ text: 'Eiweiß', ingredientId: 'egg-white', amount: a });
    const rows = agg([yolk(2), white(1)]);
    expect(labels(rows)).toEqual(['2 Eier']);
    expect(rows[0]!.buyAs?.parts).toEqual([
      { part: 'yolk', label: 'Eigelb', amount: 2 },
      { part: 'white', label: 'Eiweiß', amount: 1 },
    ]);
    expect(labels(agg([item({ text: 'Eier', ingredientId: 'egg', amount: 3 }), yolk(2)]))).toEqual(['5 Eier']);
    expect(labels(agg([yolk(1)]))).toEqual(['1 Ei']);
  });

  it('no amount or no convertible unit = at least one piece; a number alone = pieces; ranges use the upper value', () => {
    expect(labels(agg([juice()]))).toEqual(['1 Zitrone']);
    expect(labels(agg([item({ text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 1, unit: 'Spritzer' })]))).toEqual(['1 Zitrone']);
    expect(labels(agg([item({ text: 'Saft von Zitronen', ingredientId: 'lemon-juice', amount: 2 })]))).toEqual(['2 Zitronen']);
    expect(labels(agg([juice(3, 'EL', { amountMax: 4 })]))).toEqual(['2 Zitronen']);
    expect(labels(agg([juice(90, 'ml')]))).toEqual(['2 Zitronen']);
    // an amount in the small line only when all records have one
    expect(agg([juice(), juice(2)])[0]!.buyAs?.parts[0]).toEqual({ part: 'juice', label: 'Saft' });
  });

  it('keeps shops and open/ticked apart; rows of one shop stand together (decision 256)', () => {
    const rows = agg([juice(2, 'EL', { storeId: 'a' }), juice(2, 'EL', { storeId: 'b' }), juice(2, 'EL', { checked: true, storeId: 'a' })]);
    expect(labels(rows)).toEqual(['1 Zitrone', '1 Zitrone', '1 Zitrone']);
    expect(rows.map((r) => [r.storeId, r.checked])).toEqual([['a', false], ['a', true], ['b', false]]);
    expect(new Set(rows.map((r) => r.key)).size).toBe(3);
  });

  it('converts typed entries too ("Zitronensaft")', () => {
    const typed = parseShoppingEntry('2 EL Zitronensaft', catalog)!;
    expect(typed.ingredientId).toBe('lemon-juice');
    expect(labels(agg([item(typed)]))).toEqual(['1 Zitrone']);
  });

  it('shows the parts as they are when "Wie im Rezept" is chosen', () => {
    const off = custom({ id: 'lemon-juice', buyAs: false });
    const rows = agg([juice(2), zest(1)], off);
    expect(labels(rows)).toEqual(['2 Zitronensaft', '1 Bio-Zitrone']);
    expect(rows[0]!.buyAs).toBeUndefined();
  });

  it('uses an own value per piece', () => {
    const own = custom({ id: 'lemon-juice', buyAs: { id: 'lemon', part: 'juice', perPiece: { amount: 30, unit: 'ml' } } });
    expect(labels(agg([juice(4)], own))).toEqual(['2 Zitronen']);
    expect(labels(agg([juice(5)], own))).toEqual(['3 Zitronen']);
  });

  it('groups the product row under its category', () => {
    const groups = groupShoppingRows(agg([juice(2)]), (id) => catalog.get(id)?.category);
    expect(groups.map((g) => g.id)).toEqual(['fruit']);
  });

  it('leaves other aggregation as it was without parts', () => {
    const items = [
      item({ text: 'Mehl', ingredientId: 'flour', amount: 200, unit: 'g' }),
      item({ text: 'Mehl', ingredientId: 'flour', amount: 100, unit: 'g' }),
      item({ text: 'Eier', ingredientId: 'egg', amount: 2, amountMax: 3 }),
      item({ text: 'Eier', ingredientId: 'egg', amount: 1 }),
      item({ text: 'Mehl', ingredientId: 'flour', amount: 50, unit: 'g', storeId: 'a' }),
    ];
    expect(agg(items)).toEqual(aggregateShopping(items));
  });
});

describe('organic zest in its own row (decision 253)', () => {
  const nine = () => [juice(9, 'EL', { recipeIds: ['r1'] }), zest(1, 'TL', { recipeIds: ['r2'] })];

  it('9 EL juice + 1 TL zest: "1 Bio-Zitrone" right above "2 Zitronen"', () => {
    const rows = agg([item({ text: 'Milch' }), ...nine(), item({ text: 'Brot' })]);
    expect(labels(rows)).toEqual(['Milch', '1 Bio-Zitrone', '2 Zitronen', 'Brot']);
    expect(rows[1]!.buyAs).toEqual({ organic: true, parts: [{ part: 'zest', label: 'Schale' }] });
    expect(rows[2]!.buyAs).toEqual({ organic: false, parts: [{ part: 'juice', label: 'Saft', amount: 9, unit: 'EL' }] });
    // still together after more entries, also in a category group
    const more = agg([...nine(), item({ text: 'Orangen', ingredientId: 'orange', amount: 2 }), juice(1)]);
    expect(labels(more)).toEqual(['1 Bio-Zitrone', '3 Zitronen', '2 Orangen']);
    const groups = groupShoppingRows(more, (id) => catalog.get(id)?.category);
    expect(groups[0]!.rows.map(label)).toEqual(['1 Bio-Zitrone', '3 Zitronen', '2 Orangen']);
  });

  it('ticking the organic row leaves "2 Zitronen" as it is; ticking it back joins them again', () => {
    const [j, z] = nine();
    const ticked = agg([j!, { ...z!, checked: true }]);
    // the organic row stays above (decision 256)
    expect(ticked.map((r) => [label(r), r.checked])).toEqual([['1 Bio-Zitrone', true], ['2 Zitronen', false]]);
    expect(ticked[0]!.itemIds).toEqual([z!.id]);
    const both = agg([{ ...j!, checked: true }, { ...z!, checked: true }]);
    expect(both.map((r) => [label(r), r.checked])).toEqual([['1 Bio-Zitrone', true], ['2 Zitronen', true]]);
    expect(labels(agg([j!, z!]))).toEqual(['1 Bio-Zitrone', '2 Zitronen']);
  });

  it('ticking the other row leaves the organic row as it is', () => {
    const [j, z] = nine();
    expect(agg([{ ...j!, checked: true }, z!]).map((r) => [label(r), r.checked])).toEqual([['1 Bio-Zitrone', false], ['2 Zitronen', true]]);
  });

  it('moving the organic row to another shop leaves "2 Zitronen"; rows are apart in the tabs', () => {
    const [j, z] = nine();
    const rows = agg([j!, { ...z!, storeId: 'a' }]);
    expect(rows.map((r) => [label(r), r.storeId])).toEqual([['2 Zitronen', undefined], ['1 Bio-Zitrone', 'a']]);
    const shops = new Set(['a']);
    expect(labels(filterByStoreTab(rows, 'a', shops))).toEqual(['1 Bio-Zitrone']);
    expect(labels(filterByStoreTab(rows, 'none', shops))).toEqual(['2 Zitronen']);
    // both in the same shop: together in that tab
    const same = agg([{ ...j!, storeId: 'a' }, { ...z!, storeId: 'a' }]);
    expect(labels(filterByStoreTab(same, 'a', shops))).toEqual(['1 Bio-Zitrone', '2 Zitronen']);
  });

  it('deleting the organic row counts again: "3 Zitronen"', () => {
    const [j, z] = nine();
    expect(labels(agg([j!, { ...z!, deleted: true }]))).toEqual(['3 Zitronen']);
  });

  it('2 EL juice + zest: only "1 Bio-Zitrone", the juice belongs to it', () => {
    const [j, z] = [juice(2), zest(1)];
    const rows = agg([j, z]);
    expect(labels(rows)).toEqual(['1 Bio-Zitrone']);
    expect(rows[0]!.itemIds).toEqual([j.id, z.id]);
  });

  it('only zest: "1 Bio-Zitrone"; only juice: "1 Zitrone"', () => {
    expect(labels(agg([zest(1)]))).toEqual(['1 Bio-Zitrone']);
    expect(labels(agg([juice(1)]))).toEqual(['1 Zitrone']);
  });

  it('"Bio kaufen" off: "3 Zitronen" in one row', () => {
    const off = custom({ id: 'lemon-zest', buyAs: { id: 'lemon', part: 'zest', perPiece: { amount: 1, unit: 'EL' } } });
    const rows = agg(nine(), off);
    expect(labels(rows)).toEqual(['3 Zitronen']);
    expect(rows[0]!.buyAs?.parts.map((p) => p.label)).toEqual(['Saft', 'Schale']);
  });

  it('a whole "Bio-Zitrone" counts as an organic piece and is added as a whole fruit', () => {
    const rows = agg([item({ text: 'Bio-Zitrone', ingredientId: 'lemon', amount: 1 }), juice(2)]);
    expect(labels(rows)).toEqual(['1 Bio-Zitrone', '1 Zitrone']);
    expect(rows[0]!.buyAs).toEqual({ organic: true, whole: 1, parts: [] });
  });

  it('plural and article: "2 Bio-Limetten", "1 Bio-Orange"', () => {
    const limeZest = item({ text: 'Limettenschale', ingredientId: 'lime-zest', amount: 2, unit: 'EL' });
    expect(labels(agg([limeZest]))).toEqual(['2 Bio-Limetten']);
    expect(labels(agg([item({ text: 'Orangenschale', ingredientId: 'orange-zest', amount: 1, unit: 'TL' })]))).toEqual(['1 Bio-Orange']);
  });
});

describe('form "Einkaufen als" (decision 253)', () => {
  it('stores false for "Wie im Rezept", keeps the part, drops an empty amount', async () => {
    const { buyAsFromForm, sameBuyAs } = await import('../src');
    const prev = catalog.get('lemon-juice')!.buyAs;
    expect(buyAsFromForm('lemon-juice', prev, { organic: false })).toBe(false);
    expect(buyAsFromForm('lemon-juice', prev, { targetId: 'lemon', amount: 30, unit: 'ml', organic: false })).toEqual({ id: 'lemon', part: 'juice', perPiece: { amount: 30, unit: 'ml' } });
    expect(buyAsFromForm('my-juice', undefined, { targetId: 'lemon', organic: true })).toEqual({ id: 'lemon', part: 'my-juice', organic: true });
    expect(sameBuyAs(prev, buyAsFromForm('lemon-juice', prev, { targetId: 'lemon', amount: 45, unit: 'ml', organic: false }))).toBe(true);
    expect(sameBuyAs(undefined, false)).toBe(true);
    expect(sameBuyAs(prev, false)).toBe(false);
  });
});
