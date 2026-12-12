import { beforeAll, describe, expect, it } from 'vitest';
import { initDevice } from '../data/device';
import { db } from '../data/db';
import { repos } from '../repositories';
import { addNote, deleteRecipe, deleteRecipes, expireDeletedRecipes, getDeletedRecipes, purgeRecipe, restoreRecipe, restoreRecipes, saveRecipe, setFavorite } from './recipes';

beforeAll(async () => {
  await initDevice();
});

const draft = (title: string) => ({ title, servings: 2, ingredients: [], steps: [], tags: [] }) as unknown as Parameters<typeof saveRecipe>[0];

describe('deleted recipes (U4)', () => {
  it('lists a deleted recipe and restores it with its note and favourite', async () => {
    const r = await saveRecipe(draft('Papierkorb-Test'));
    await addNote(r.id, 'Mehr Salz');
    await addNote(r.id, 'Schon vorher gelöscht');
    const early = (await repos.notes.where('recipeId', r.id)).find((n) => n.text === 'Schon vorher gelöscht')!;
    await repos.notes.remove(early.id);
    await setFavorite(r.id, true);

    await deleteRecipe(r.id);
    expect(await repos.recipes.get(r.id)).toBeUndefined();
    expect((await getDeletedRecipes()).map((d) => d.recipe.id)).toContain(r.id);

    await restoreRecipe(r.id);
    expect((await repos.recipes.get(r.id))?.title).toBe('Papierkorb-Test');
    expect(await repos.favorites.get(r.id)).toBeDefined();
    // only what was deleted together with the recipe comes back
    expect((await repos.notes.where('recipeId', r.id)).map((n) => n.text)).toEqual(['Mehr Salz']);
    expect((await getDeletedRecipes()).map((d) => d.recipe.id)).not.toContain(r.id);
  });

  it('hides a recipe deleted for good and expires old ones', async () => {
    const a = await saveRecipe(draft('Endgültig'));
    await deleteRecipe(a.id);
    await purgeRecipe(a.id);
    expect((await getDeletedRecipes()).map((d) => d.recipe.id)).not.toContain(a.id);
    expect((await repos.recipes.getRaw(a.id))?.deleted).toBe(true);

    const b = await saveRecipe(draft('Alt'));
    await deleteRecipe(b.id);
    const tomb = await repos.recipes.getRaw(b.id);
    await db.collection('recipes').put({ ...tomb!, updatedAt: '2020-01-01T00:00:00.000Z' });
    expect(await expireDeletedRecipes()).toBeGreaterThanOrEqual(1);
    expect((await getDeletedRecipes()).map((d) => d.recipe.id)).not.toContain(b.id);
  });

  it('deletes several recipes at once and brings them back (multi-select)', async () => {
    const a = await saveRecipe(draft('Auswahl A'));
    const b = await saveRecipe(draft('Auswahl B'));
    const keep = await saveRecipe(draft('Bleibt'));
    await setFavorite(a.id, true);

    await deleteRecipes([a.id, b.id]);
    expect(await repos.recipes.get(a.id)).toBeUndefined();
    expect(await repos.recipes.get(b.id)).toBeUndefined();
    expect(await repos.recipes.get(keep.id)).toBeDefined();
    expect(await repos.favorites.get(a.id)).toBeUndefined();
    const trash = (await getDeletedRecipes()).map((d) => d.recipe.id);
    expect(trash).toEqual(expect.arrayContaining([a.id, b.id]));

    await restoreRecipes([a.id, b.id]);
    expect((await repos.recipes.get(a.id))?.title).toBe('Auswahl A');
    expect((await repos.recipes.get(b.id))?.title).toBe('Auswahl B');
    expect(await repos.favorites.get(a.id)).toBeDefined();
  });
});
