import { beforeEach, describe, expect, it } from 'vitest';
import type { ShoppingItem } from '@recip/shared';
import { resetDb } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { repos } from '../../src/repositories';
import { updateShoppingRow } from '../../src/services/shopping';

beforeEach(async () => {
  await resetDb();
  await initDevice();
});

const put = (items: (Partial<ShoppingItem> & { id: string; text: string })[]) =>
  repos.shopping.putMany(items.map((i) => ({ checked: false, createdAt: '1', ...i }) as ShoppingItem));

describe('updateShoppingRow (decision 242)', () => {
  it('changes one record and keeps fields it does not know', async () => {
    await put([{ id: 'a', text: 'Zwiebeln', ingredientId: 'onion', amount: 2, addedBy: 'p1', store: 'market' } as never]);
    const removed = await updateShoppingRow(['a'], { text: 'Zwiebeln', amount: 3, amountMax: undefined, unit: undefined });
    expect(removed).toEqual([]);
    const a = (await repos.shopping.get('a')) as ShoppingItem & { store?: string };
    expect(a).toMatchObject({ text: 'Zwiebeln', ingredientId: 'onion', amount: 3, addedBy: 'p1', store: 'market' });
    expect(a.unit).toBeUndefined();
  });

  it('removes the amount and the range when they are cleared', async () => {
    await put([{ id: 'a', text: 'Eier', amount: 2, amountMax: 3, unit: 'Stück' }]);
    await updateShoppingRow(['a'], { text: 'Eier', amount: undefined, amountMax: 4, unit: '' });
    const a = (await repos.shopping.get('a'))!;
    expect(a.amount).toBeUndefined();
    expect(a.amountMax).toBeUndefined();
    expect(a.unit).toBeUndefined();
  });

  it('matches a new name in the catalog again', async () => {
    await put([{ id: 'a', text: 'Zwiebeln', ingredientId: 'onion', amount: 2 }]);
    await updateShoppingRow(['a'], { text: 'große Kartoffeln', amount: 4, amountMax: undefined, unit: undefined });
    expect(await repos.shopping.get('a')).toMatchObject({ text: 'große Kartoffeln', ingredientId: 'potato', amount: 4 });
    await updateShoppingRow(['a'], { text: 'Spülmittel', amount: undefined, amountMax: undefined, unit: undefined });
    expect((await repos.shopping.get('a'))!.ingredientId).toBeUndefined();
  });

  it('turns a combined row into one record with all recipe ids', async () => {
    await put([
      { id: 'a', text: 'Mehl', ingredientId: 'flour', amount: 200, unit: 'g', recipeIds: ['r1'] },
      { id: 'b', text: 'Mehl', ingredientId: 'flour', amount: 100, unit: 'g', recipeIds: ['r2', 'r1'] },
    ]);
    const removed = await updateShoppingRow(['a', 'b'], { text: 'Mehl', amount: 500, amountMax: undefined, unit: 'g' });
    expect(removed).toEqual(['b']);
    expect(await repos.shopping.get('a')).toMatchObject({ amount: 500, unit: 'g', ingredientId: 'flour', recipeIds: ['r1', 'r2'] });
    expect(await repos.shopping.get('b')).toBeUndefined();
    expect((await repos.shopping.getRaw('b'))?.deleted).toBe(true);
  });
});
