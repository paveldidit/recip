import { beforeAll, describe, expect, it } from 'vitest';
import { initDevice } from '../data/device';
import { repos } from '../repositories';
import { addPlanEntry, addPlanToShopping, movePlanEntry, removePlanEntry, restorePlanEntry, setPlanServings } from './meal-plan';
import { deleteRecipe, restoreRecipe, saveRecipe } from './recipes';

beforeAll(async () => {
  await initDevice();
});

const draft = (title: string) =>
  ({
    title,
    servings: 2,
    ingredients: [
      { raw: '300 g Linsen', name: 'Linsen', amount: 300, unit: 'g' },
      { raw: '1 Zwiebel', name: 'Zwiebel', amount: 1 },
    ],
    steps: [],
    tags: [],
  }) as unknown as Parameters<typeof saveRecipe>[0];

describe('meal plan service', () => {
  it('adds recipe and text entries, moves and deletes them with undo', async () => {
    const r = await saveRecipe(draft('Plan-Test Linsen'));
    const a = await addPlanEntry({ date: '2026-12-22', slot: 'lunch', recipeId: r.id });
    const b = await addPlanEntry({ date: '2026-12-22', slot: 'dinner', text: '  Reste  ' });
    expect(a).toMatchObject({ recipeId: r.id, slot: 'lunch' });
    expect(a.text).toBeUndefined();
    expect(b).toMatchObject({ text: 'Reste' });

    await movePlanEntry(a.id, '2026-12-23', 'dinner');
    expect(await repos.mealPlan.get(a.id)).toMatchObject({ date: '2026-12-23', slot: 'dinner' });

    await removePlanEntry(b.id);
    expect(await repos.mealPlan.get(b.id)).toBeUndefined();
    await restorePlanEntry(b.id);
    expect((await repos.mealPlan.get(b.id))?.text).toBe('Reste');
  });

  it('puts the chosen entries on the shopping list in their servings and marks them', async () => {
    const r = await saveRecipe(draft('Plan-Test Einkauf'));
    const e = await addPlanEntry({ date: '2026-12-24', slot: 'dinner', recipeId: r.id });
    await setPlanServings(e.id, 4);
    const text = await addPlanEntry({ date: '2026-12-24', slot: 'lunch', text: 'Essen gehen' });

    const n = await addPlanToShopping([e.id, text.id], { skipStaples: true });
    expect(n).toBe(2);
    const items = (await repos.shopping.all()).filter((i) => i.recipeIds?.includes(r.id)).sort((x, y) => (x.addedIndex ?? 0) - (y.addedIndex ?? 0));
    expect(items.map((i) => `${i.amount} ${i.unit ?? ''} ${i.text}`.replace(/ +/g, ' '))).toEqual(['600 g Linsen', '2 Zwiebel']);
    expect((await repos.mealPlan.get(e.id))?.shoppingAddedAt).toBeTruthy();
    expect((await repos.mealPlan.get(text.id))?.shoppingAddedAt).toBeUndefined();
  });

  it('deletes plan entries with their recipe and brings them back with it', async () => {
    const r = await saveRecipe(draft('Plan-Test Löschen'));
    const e = await addPlanEntry({ date: '2026-12-25', slot: 'dinner', recipeId: r.id });
    await deleteRecipe(r.id);
    expect(await repos.mealPlan.get(e.id)).toBeUndefined();
    await restoreRecipe(r.id);
    expect(await repos.mealPlan.get(e.id)).toMatchObject({ recipeId: r.id, date: '2026-12-25' });
  });
});
