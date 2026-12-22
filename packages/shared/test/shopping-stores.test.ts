import { describe, expect, it } from 'vitest';
import {
  ALL_STORES_TAB,
  NO_STORE_TAB,
  aggregateShopping,
  extendTabOrder,
  filterByStoreTab,
  groupShoppingRows,
  mergeRecords,
  openCountsByTab,
  reorderStores,
  resolveShoppingTab,
  sortStores,
  storeTabOrder,
  type ShoppingItem,
  type Store,
} from '../src';

let n = 0;
const item = (p: Partial<ShoppingItem> & { text: string }): ShoppingItem =>
  ({ id: `i${++n}`, checked: false, updatedAt: '', updatedBy: 'd', ...p }) as ShoppingItem;
const store = (id: string, name: string, order: number, p: Partial<Store> = {}): Store =>
  ({ id, name, order, updatedAt: '2026-12-20T10:00:00.000Z', updatedBy: 'd', ...p }) as Store;

const shops = new Set(['a', 'b']);

describe('shops on the shopping list (decision 244)', () => {
  it('combines records only within the same shop', () => {
    const rows = aggregateShopping([
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 200, unit: 'g', storeId: 'a' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 100, unit: 'g', storeId: 'b' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 50, unit: 'g', storeId: 'a' }),
      item({ text: 'Mehl', ingredientId: 'mehl', amount: 10, unit: 'g' }),
    ]);
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.storeId === 'a')).toMatchObject({ amount: 250 });
    expect(rows.find((r) => r.storeId === 'b')).toMatchObject({ amount: 100 });
    expect(rows.find((r) => r.storeId === undefined)).toMatchObject({ amount: 10 });
    expect(new Set(rows.map((r) => r.key)).size).toBe(3);
  });

  it('filters rows per tab; unknown shop ids count as "Ohne Laden"', () => {
    const rows = aggregateShopping([
      item({ text: 'Milch', storeId: 'a' }),
      item({ text: 'Brot', storeId: 'b' }),
      item({ text: 'Reis' }),
      item({ text: 'Seife', storeId: 'gone' }),
    ]);
    expect(filterByStoreTab(rows, ALL_STORES_TAB, shops)).toHaveLength(4);
    expect(filterByStoreTab(rows, 'a', shops).map((r) => r.text)).toEqual(['Milch']);
    expect(filterByStoreTab(rows, NO_STORE_TAB, shops).map((r) => r.text)).toEqual(['Reis', 'Seife']);
  });

  it('keeps the category groups and "Erledigt" inside a tab', () => {
    const rows = aggregateShopping([
      item({ text: 'Milch', ingredientId: 'milch', storeId: 'a' }),
      item({ text: 'Spülmittel', storeId: 'a', checked: true }),
      item({ text: 'Brot', storeId: 'b' }),
    ]);
    const groups = groupShoppingRows(filterByStoreTab(rows, 'a', shops), (id) => (id === 'milch' ? 'dairy' : undefined));
    expect(groups.map((g) => g.id)).toEqual(['dairy', 'done']);
  });

  it('counts open rows per tab', () => {
    const rows = aggregateShopping([
      item({ text: 'Milch', storeId: 'a' }),
      item({ text: 'Butter', storeId: 'a', checked: true }),
      item({ text: 'Reis' }),
    ]);
    const c = openCountsByTab(rows, shops);
    expect(Object.fromEntries(c)).toEqual({ all: 2, none: 1, a: 1, b: 0 });
  });

  it('falls back to "Alle" when the remembered tab is gone', () => {
    expect(resolveShoppingTab(undefined, shops)).toBe('all');
    expect(resolveShoppingTab('a', shops)).toBe('a');
    expect(resolveShoppingTab('gone', shops)).toBe('all');
    expect(resolveShoppingTab('none', shops)).toBe('none');
    expect(resolveShoppingTab('none', new Set())).toBe('all');
  });

  it('sorts shops by order, then name, and leaves deleted ones out', () => {
    const list = sortStores([store('x', 'Drogerie', 2), store('y', 'Laden B', 1), store('z', 'Laden A', 1), store('w', 'Alt', 0, { deleted: true })]);
    expect(list.map((s) => s.name)).toEqual(['Laden A', 'Laden B', 'Drogerie']);
  });

  it('sorts the tabs by open entries, "Ohne Laden" like a shop (decision 278)', () => {
    const list = [store('a', 'A', 0), store('b', 'B', 1), store('c', 'C', 2)];
    expect(storeTabOrder(list, new Map([['a', 0], ['b', 1], ['c', 4], ['none', 2]]))).toEqual(['c', 'none', 'b', 'a']);
  });

  it('equal counts keep the order of the shops, with "Ohne Laden" after them (decision 278)', () => {
    const list = [store('b', 'B', 0), store('a', 'A', 1), store('c', 'C', 2)];
    expect(storeTabOrder(list, new Map([['a', 2], ['b', 2], ['c', 3], ['none', 2]]))).toEqual(['c', 'b', 'a', 'none']);
    expect(storeTabOrder(list, new Map([['all', 0], ['none', 0]]))).toEqual(['b', 'a', 'c', 'none']);
    expect(storeTabOrder([], new Map([['none', 3]]))).toEqual(['none']);
  });

  it('keeps places while the list is open: new shops at the end, deleted ones keep their slot (decision 278)', () => {
    const order = ['c', 'none', 'a', 'b'];
    expect(extendTabOrder(order, [store('a', 'A', 0), store('b', 'B', 1)])).toBe(order);
    expect(extendTabOrder(order, [store('d', 'D', 0), store('a', 'A', 1)])).toEqual(['c', 'none', 'a', 'b', 'd']);
  });

  it('moving a shop writes only the shops whose position changes', () => {
    const list = [store('a', 'A', 0), store('b', 'B', 1), store('c', 'C', 2)];
    expect(reorderStores(list, 2, 1)).toEqual([
      { id: 'c', order: 1 },
      { id: 'b', order: 2 },
    ]);
    expect(reorderStores(list, 0, 0)).toEqual([]);
    expect(reorderStores(list, 0, 5)).toEqual([]);
  });

  it('merges shops per record and keeps unknown fields', () => {
    const local = [store('a', 'Laden A', 0, { updatedAt: '2026-12-20T10:00:05.000Z' }), store('b', 'Laden B', 1)];
    const remote = [
      store('a', 'Markt', 3, { updatedAt: '2026-12-20T10:00:01.000Z' }),
      { ...store('b', 'Laden B', 0, { updatedAt: '2026-12-20T10:00:09.000Z' }), color: 'green' } as Store,
      store('c', 'Drogerie', 2),
    ];
    const merged = mergeRecords(local, remote);
    expect(merged.map((s) => [s.id, s.name, s.order])).toEqual([
      ['a', 'Laden A', 0],
      ['b', 'Laden B', 0],
      ['c', 'Drogerie', 2],
    ]);
    expect((merged[1] as Store & { color?: string }).color).toBe('green');
  });
});
