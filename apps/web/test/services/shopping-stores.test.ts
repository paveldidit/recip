import { beforeEach, describe, expect, it } from 'vitest';
import type { ShoppingItem } from '@recip/shared';
import { resetDb } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { repos } from '../../src/repositories';
import { addShoppingFromText, clearShopping, removeChecked, restoreShoppingItems, setChecked, updateShoppingRow } from '../../src/services/shopping';
import { addStore, deleteStore, getStores, moveStore, renameStore, restoreStore } from '../../src/services/stores';
import { addMissingToShopping } from '../../src/services/leftovers';

beforeEach(async () => {
  await resetDb();
  await initDevice();
});

const put = (items: (Partial<ShoppingItem> & { id: string; text: string })[]) =>
  repos.shopping.putMany(items.map((i) => ({ checked: false, createdAt: '1', ...i }) as ShoppingItem));

describe('shops (decision 244)', () => {
  it('adds, renames and moves shops; each shop is its own record', async () => {
    const a = (await addStore(' Laden  A '))!;
    const b = (await addStore('Laden B'))!;
    expect(await addStore('  ')).toBeUndefined();
    expect((await getStores()).map((s) => s.name)).toEqual(['Laden A', 'Laden B']);
    await repos.stores.put({ ...(await repos.stores.get(a.id))!, color: 'green' } as never);
    await renameStore(a.id, 'Markt');
    await moveStore(b.id, -1);
    const list = await getStores();
    expect(list.map((s) => s.name)).toEqual(['Laden B', 'Markt']);
    expect((list[1] as unknown as { color: string }).color).toBe('green');
    await moveStore(b.id, -1); // already first: nothing changes
    expect((await getStores()).map((s) => s.name)).toEqual(['Laden B', 'Markt']);
  });

  it('typed entries take the shop of the tab, entries from leftovers none', async () => {
    const a = (await addStore('Laden A'))!;
    await addShoppingFromText('Milch, Brot', { storeId: a.id });
    await addShoppingFromText('Reis');
    await addMissingToShopping({
      recipe: { id: 'r1', title: 'T', ingredients: [{ raw: '100 g Feta', ingredientId: 'feta', amount: 100, unit: 'g' }] } as never,
      missing: ['feta'],
    });
    const all = await repos.shopping.all();
    expect(all.filter((i) => i.storeId === a.id).map((i) => i.text).sort()).toEqual(['Brot', 'Milch']);
    expect(all.filter((i) => !i.storeId)).toHaveLength(2);
  });

  it('deleting a shop moves its entries to "Ohne Laden"; undo brings both back', async () => {
    const a = (await addStore('Laden A'))!;
    await put([
      { id: 'x', text: 'Milch', storeId: a.id, addedBy: 'p1' },
      { id: 'y', text: 'Seife', storeId: a.id, checked: true },
      { id: 'z', text: 'Reis' },
    ]);
    const d = await deleteStore(a.id);
    expect(d.itemIds.sort()).toEqual(['x', 'y']);
    expect(await getStores()).toEqual([]);
    const x = (await repos.shopping.get('x'))!;
    expect(x.storeId).toBeUndefined();
    expect(x.addedBy).toBe('p1');
    expect(JSON.parse(JSON.stringify(x))).not.toHaveProperty('storeId');
    await restoreStore(d);
    expect((await getStores()).map((s) => s.name)).toEqual(['Laden A']);
    expect((await repos.shopping.get('x'))!.storeId).toBe(a.id);
  });

  it('updateShoppingRow keeps the shop, changes it, or removes it', async () => {
    await put([{ id: 'a', text: 'Milch', storeId: 's1' }]);
    await updateShoppingRow(['a'], { text: 'Milch', amount: 1, amountMax: undefined, unit: 'l' });
    expect((await repos.shopping.get('a'))!.storeId).toBe('s1');
    await updateShoppingRow(['a'], { text: 'Milch', amount: 1, amountMax: undefined, unit: 'l', storeId: 's2' });
    expect((await repos.shopping.get('a'))!.storeId).toBe('s2');
    await updateShoppingRow(['a'], { text: 'Milch', amount: 1, amountMax: undefined, unit: 'l', storeId: undefined });
    expect((await repos.shopping.get('a'))!.storeId).toBeUndefined();
  });

  it('ticking and undo keep the shop', async () => {
    await put([{ id: 'a', text: 'Milch', storeId: 's1' }]);
    await setChecked(['a'], true);
    expect(await repos.shopping.get('a')).toMatchObject({ checked: true, storeId: 's1' });
    await repos.shopping.removeMany(['a']);
    await restoreShoppingItems(['a']);
    expect(await repos.shopping.get('a')).toMatchObject({ checked: true, storeId: 's1' });
  });

  it('"Abgehakte entfernen" and "Liste leeren" act on the open tab, under "Alle" on everything', async () => {
    const a = (await addStore('Laden A'))!;
    await put([
      { id: 'x', text: 'Milch', storeId: a.id, checked: true },
      { id: 'y', text: 'Brot', storeId: a.id },
      { id: 'z', text: 'Reis', checked: true },
      { id: 'w', text: 'Seife', storeId: 'gone', checked: true },
    ]);
    expect(await removeChecked(a.id)).toEqual(['x']);
    expect((await removeChecked('none')).sort()).toEqual(['w', 'z']);
    await put([{ id: 'v', text: 'Salz', checked: true }]);
    expect(await clearShopping(a.id)).toEqual(['y']);
    expect(await removeChecked()).toEqual(['v']);
    expect(await repos.shopping.all()).toEqual([]);
  });
});
