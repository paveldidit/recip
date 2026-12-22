import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { IngredientCatalog, aggregateShopping, groupShoppingRows, type Ingredient, type ShoppingItem, type ShoppingRow } from '../src';

/** Ticked rows keep their exact place until they move under "Erledigt" (decision 256). */

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const categoryOf = (id: string) => catalog.get(id)?.category;

let n = 0;
const item = (p: Partial<ShoppingItem> & { text: string }): ShoppingItem =>
  ({ id: `p${String(++n).padStart(3, '0')}`, checked: false, updatedAt: '', updatedBy: 'd', ...p }) as ShoppingItem;
const label = (r: ShoppingRow) => `${r.amount ?? ''} ${r.text}`.trim();
const tick = (items: ShoppingItem[], ids: readonly string[], checked = true) => items.map((i) => (ids.includes(i.id) ? { ...i, checked } : i));
/** Labels per group, as the page shows them. */
const shown = (items: ShoppingItem[], pinned: readonly string[] = []) =>
  groupShoppingRows(aggregateShopping(items, catalog), categoryOf, new Set(pinned)).map((g) => [g.id, g.rows.map(label)] as const);

describe('ticked rows keep their place (decision 256)', () => {
  const veg = () => [
    item({ text: 'Zwiebeln', ingredientId: 'onion', amount: 2 }),
    item({ text: 'Karotten', ingredientId: 'carrot', amount: 3 }),
    item({ text: 'Lauch', ingredientId: 'leek', amount: 1 }),
  ];

  it('three entries of one category: the first ticked and pinned stays first', () => {
    const items = veg();
    expect(new Set(items.map((i) => categoryOf(i.ingredientId!))).size).toBe(1);
    const before = shown(items);
    const ticked = tick(items, [items[0]!.id]);
    expect(shown(ticked, [items[0]!.id])).toEqual(before);
    // once the page lets it go, it is under "Erledigt"
    expect(shown(ticked).at(-1)).toEqual(['done', ['2 Zwiebeln']]);
  });

  it('taken back from "Erledigt", an entry is at its old place again', () => {
    const items = veg();
    const before = shown(items);
    const ticked = tick(items, [items[1]!.id]);
    expect(shown(ticked)[0]![1]).toEqual(['2 Zwiebeln', '1 Lauch']);
    expect(shown(tick(ticked, [items[1]!.id], false))).toEqual(before);
  });

  it('a combined row keeps its place, ticked and taken back', () => {
    const items = [
      item({ text: 'Mehl', ingredientId: 'flour', amount: 200, unit: 'g' }),
      item({ text: 'Zucker', ingredientId: 'sugar', amount: 100, unit: 'g' }),
      item({ text: 'Mehl', ingredientId: 'flour', amount: 100, unit: 'g' }),
      item({ text: 'Salz', ingredientId: 'salt' }),
    ];
    const rows = aggregateShopping(items, catalog);
    expect(rows.map(label)).toEqual(['300 Mehl', '100 Zucker', 'Salz']);
    const flour = rows[0]!.itemIds;
    expect(aggregateShopping(tick(items, flour), catalog).map((r) => [label(r), r.checked])).toEqual([
      ['300 Mehl', true],
      ['100 Zucker', false],
      ['Salz', false],
    ]);
    expect(aggregateShopping(tick(tick(items, flour), flour, false), catalog).map(label)).toEqual(rows.map(label));
  });

  it('organic row and the other pieces stay right below each other, whichever is ticked', () => {
    const items = [
      item({ text: 'Bananen', ingredientId: 'banana', amount: 2 }),
      item({ text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 9, unit: 'EL' }),
      item({ text: 'Zitronenschale', ingredientId: 'lemon-zest', amount: 1, unit: 'TL' }),
      item({ text: 'Äpfel', ingredientId: 'apple', amount: 4 }),
    ];
    const order = ['2 Bananen', '1 Bio-Zitrone', '2 Zitronen', '4 Äpfel'];
    expect(aggregateShopping(items, catalog).map(label)).toEqual(order);
    const juice = items[1]!.id;
    const zest = items[2]!.id;
    for (const ids of [[zest], [juice], [zest, juice]]) {
      const rows = aggregateShopping(tick(items, ids), catalog);
      expect(rows.map(label)).toEqual(order);
      expect(shown(tick(items, ids), ids)).toEqual(shown(items));
    }
  });

  it('rows checked on the other phone (not pinned) leave, the others do not move', () => {
    const items = veg();
    expect(shown(tick(items, [items[1]!.id]))).toEqual([
      ['vegetables', ['2 Zwiebeln', '1 Lauch']],
      ['done', ['3 Karotten']],
    ]);
  });
});

describe('newest entries first in their group (decision 256)', () => {
  const at = (s: number) => `2026-12-22T10:00:0${s}.000Z`;
  const veg = (text: string, ingredientId: string, createdAt: string, p: Partial<ShoppingItem> = {}) =>
    item({ text, ingredientId, amount: 1, createdAt, ...p });
  const rowsOf = (items: ShoppingItem[]) => groupShoppingRows(aggregateShopping(items, catalog), categoryOf)[0]!.rows.map((r) => r.text);

  it('typed one after the other: the last one is on top', () => {
    const items = [veg('Zwiebeln', 'onion', at(1)), veg('Lauch', 'leek', at(2)), veg('Zucchini', 'zucchini', at(3))];
    expect(rowsOf(items)).toEqual(['Zucchini', 'Lauch', 'Zwiebeln']);
  });

  it('several ingredients of a recipe at once: in the recipe order, above the older entries', () => {
    const recipe = ['Karotten:carrot', 'Lauch:leek', 'Zucchini:zucchini'].map((x, i) => {
      const [text, id] = x.split(':') as [string, string];
      return veg(text, id, at(5), { addedIndex: i, recipeIds: ['r1'] });
    });
    // stored in any order (random ids)
    expect(rowsOf([recipe[2]!, veg('Zwiebeln', 'onion', at(1)), recipe[0]!, recipe[1]!])).toEqual(['Karotten', 'Lauch', 'Zucchini', 'Zwiebeln']);
  });

  it('a combined row stays at its oldest record when the same ingredient comes again', () => {
    const items = [veg('Zwiebeln', 'onion', at(1)), veg('Lauch', 'leek', at(2))];
    expect(rowsOf(items)).toEqual(['Lauch', 'Zwiebeln']);
    const more = [...items, veg('Zwiebeln', 'onion', at(3), { recipeIds: ['r2'] })];
    const rows = aggregateShopping(more, catalog);
    expect(rows.map(label)).toEqual(['1 Lauch', '2 Zwiebeln']);
    expect(rows[1]!.itemIds[0]).toBe(items[0]!.id);
  });

  it('ticking, editing (spread keeps createdAt) and another shop do not move a row', () => {
    const items = [veg('Zwiebeln', 'onion', at(1)), veg('Lauch', 'leek', at(2)), veg('Zucchini', 'zucchini', at(3))];
    const before = rowsOf(items);
    const lauch = items[1]!;
    const changed = items.map((i) => (i.id === lauch.id ? { ...i, text: 'Porree', amount: 3, updatedAt: at(9) } : i));
    expect(rowsOf(changed)).toEqual(['Zucchini', 'Porree', 'Zwiebeln']);
    expect(aggregateShopping(tick(items, [lauch.id]), catalog).map((r) => r.text)).toEqual(before);
    expect(aggregateShopping(items.map((i) => (i.id === lauch.id ? { ...i, storeId: 's1' } : i)), catalog).map((r) => r.text)).toEqual(before);
  });

  it('organic row and the other lemons stay together, organic first, at the oldest part', () => {
    const items = [
      item({ text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 9, unit: 'EL', createdAt: at(1) }),
      item({ text: 'Äpfel', ingredientId: 'apple', amount: 4, createdAt: at(2) }),
      item({ text: 'Zitronenschale', ingredientId: 'lemon-zest', amount: 1, unit: 'TL', createdAt: at(3) }),
    ];
    expect(aggregateShopping(items, catalog).map(label)).toEqual(['4 Äpfel', '1 Bio-Zitrone', '2 Zitronen']);
    expect(aggregateShopping(tick(items, [items[2]!.id]), catalog).map(label)).toEqual(['4 Äpfel', '1 Bio-Zitrone', '2 Zitronen']);
  });

  it('entries of older app versions (no createdAt) come last, in the order as before', () => {
    const old = [item({ text: 'Salz', ingredientId: 'salt' }), item({ text: 'Pfeffer' })];
    const rows = aggregateShopping([old[1]!, item({ text: 'Zucker', ingredientId: 'sugar', createdAt: at(1) }), old[0]!], catalog);
    expect(rows.map((r) => r.text)).toEqual(['Zucker', 'Salz', 'Pfeffer']);
  });
});
