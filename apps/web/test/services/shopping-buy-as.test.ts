import { beforeEach, describe, expect, it } from 'vitest';
import { aggregateShopping, type ShoppingItem } from '@recip/shared';
import { resetDb } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { repos } from '../../src/repositories';
import { addShoppingFromText, moveShoppingItems, updateShoppingRow } from '../../src/services/shopping';
import { getCatalog, updateIngredient } from '../../src/services/catalog';

beforeEach(async () => {
  await resetDb();
  await initDevice();
});

const put = (items: (Partial<ShoppingItem> & { id: string; text: string })[]) =>
  repos.shopping.putMany(items.map((i) => ({ checked: false, createdAt: '1', ...i }) as ShoppingItem));
const rows = async () => aggregateShopping(await repos.shopping.all(), await getCatalog());
const labels = async () => (await rows()).map((r) => `${r.amount ?? ''} ${r.text}`.trim());

describe('"Einkaufen als" in the app (decision 253)', () => {
  it('converts typed "Zitronensaft" and keeps the record as typed', async () => {
    await addShoppingFromText('3 EL Zitronensaft');
    const [rec] = await repos.shopping.all();
    expect(rec).toMatchObject({ text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 3, unit: 'EL' });
    expect(await labels()).toEqual(['1 Zitrone']);
  });

  it('a new shop moves all records of the row and keeps them, unknown fields too', async () => {
    await put([
      { id: 'j', text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 9, unit: 'EL', extra: 'x' } as never,
      { id: 'z', text: 'Zitronenschale', ingredientId: 'lemon-zest', amount: 1, unit: 'TL' },
    ]);
    await moveShoppingItems(['z'], 'shop-a');
    expect(await repos.shopping.get('z')).toMatchObject({ storeId: 'shop-a', ingredientId: 'lemon-zest' });
    await moveShoppingItems(['j'], 'shop-a');
    expect(await repos.shopping.get('j')).toMatchObject({ storeId: 'shop-a', extra: 'x' });
    expect(await labels()).toEqual(['1 Bio-Zitrone', '2 Zitronen']);
    await moveShoppingItems(['j', 'z'], undefined);
    expect((await repos.shopping.get('j'))!.storeId).toBeUndefined();
  });

  it('changing the count makes one entry of the product that is not converted again', async () => {
    await put([
      { id: 'j', text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 4, unit: 'EL', recipeIds: ['r1'] },
      { id: 'k', text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 1, unit: 'EL', recipeIds: ['r2'] },
    ]);
    await updateShoppingRow(['j', 'k'], { text: 'Zitronen', amount: 3, amountMax: undefined, unit: undefined, ingredientId: 'lemon' });
    expect(await repos.shopping.get('j')).toMatchObject({ text: 'Zitronen', ingredientId: 'lemon', amount: 3, recipeIds: ['r1', 'r2'] });
    expect((await repos.shopping.all()).map((i) => i.id)).toEqual(['j']);
    expect(await labels()).toEqual(['3 Zitronen']);
  });

  it('"Wie im Rezept" in the catalog shows the parts again', async () => {
    await put([
      { id: 'j', text: 'Zitronensaft', ingredientId: 'lemon-juice', amount: 2, unit: 'EL' },
      { id: 'z', text: 'Zitronenschale', ingredientId: 'lemon-zest', amount: 1, unit: 'TL' },
    ]);
    expect(await labels()).toEqual(['1 Bio-Zitrone']);
    await updateIngredient('lemon-juice', { buyAs: false });
    await updateIngredient('lemon-zest', { buyAs: false });
    expect(await labels()).toEqual(['2 Zitronensaft', '1 Zitronenschale']);
    expect(await repos.ingredientsCustom.get('lemon-zest')).toMatchObject({ buyAs: false });
  });
});
