import { beforeEach, describe, expect, it } from 'vitest';
import type { Recipe } from '@recip/shared';
import { resetDb } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { repos } from '../../src/repositories';
import { createCollection, deleteCollection } from '../../src/services/collections';
import { deleteRecipe } from '../../src/services/recipes';
import { getLibraryCounts } from '../../src/services/stats';

const recipe = (id: string, extra: Partial<Recipe> = {}) => ({ id, title: id, ingredients: [], steps: [], ...extra }) as unknown as Recipe;

beforeEach(async () => {
  resetDb();
  await initDevice();
});

describe('numbers on "Mehr" (decision 174)', () => {
  it('counts recipes, collections and imported recipes to check, without deleted ones', async () => {
    expect(await getLibraryCounts()).toEqual({ recipes: 0, collections: 0, inbox: 0 });
    await repos.recipes.put(recipe('a'));
    await repos.recipes.put(recipe('b'));
    await repos.recipes.put(recipe('c', { inbox: true }));
    await createCollection({ name: 'Sommer' });
    const winter = await createCollection({ name: 'Winter' });
    expect(await getLibraryCounts()).toEqual({ recipes: 2, collections: 2, inbox: 1 });

    await deleteRecipe('b');
    await deleteRecipe('c');
    await deleteCollection(winter.id);
    expect(await getLibraryCounts()).toEqual({ recipes: 1, collections: 1, inbox: 0 });
  });
});
