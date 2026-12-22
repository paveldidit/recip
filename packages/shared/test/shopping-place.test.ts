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
