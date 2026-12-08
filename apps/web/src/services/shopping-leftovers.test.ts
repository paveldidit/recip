import { beforeAll, describe, expect, it } from 'vitest';
import type { Recipe } from '@recip/shared';
import { initDevice } from '../data/device';
import { repos } from '../repositories';
import { addMissingToShopping } from './leftovers';
import { addShoppingFromText, clearShopping, removeChecked, setChecked } from './shopping';

beforeAll(async () => {
  await initDevice();
});

describe('shopping service', () => {
  it('adds parsed text, toggles and removes checked records', async () => {
    await clearShopping();
    expect(await addShoppingFromText('200 g Mehl')).toBe(true);
    expect(await addShoppingFromText('Spülmittel')).toBe(true);
    expect(await addShoppingFromText('  ')).toBe(false);
    const all = await repos.shopping.all();
    expect(all).toHaveLength(2);
    expect(all.find((i) => i.text === 'Spülmittel')?.ingredientId).toBeUndefined();
    await setChecked([all[0]!.id], true);
    await removeChecked();
    expect(await repos.shopping.all()).toHaveLength(1);
    await clearShopping();
    expect(await repos.shopping.all()).toHaveLength(0);
  });

  it('puts missing ingredients of a leftover match on the list', async () => {
    await clearShopping();
    const recipe = {
      id: 'r1',
      title: 'Test',
      ingredients: [
        { raw: '2 Zucchini', ingredientId: 'zucchini', amount: 2 },
        { raw: '100 g Feta', ingredientId: 'feta', amount: 100, unit: 'g' },
      ],
    } as unknown as Recipe;
    const n = await addMissingToShopping({ recipe, missing: ['feta'] });
    expect(n).toBe(1);
    const items = await repos.shopping.all();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ ingredientId: 'feta', amount: 100, unit: 'g', recipeIds: ['r1'], checked: false });
  });
});
