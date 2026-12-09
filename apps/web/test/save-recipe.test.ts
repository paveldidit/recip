import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from '../src/data/db';
import { initDevice } from '../src/data/device';
import { saveRecipe } from '../src/services/recipes';
import { repos } from '../src/repositories';

describe('saveRecipe', () => {
  beforeEach(async () => {
    resetDb();
    await initDevice();
  });

  it('leaves the inbox and clears issues when accepted', async () => {
    const draft = {
      title: 'Testgericht',
      language: 'de' as const,
      servings: 2,
      ingredients: [{ raw: 'etwas Unbekanntes', name: 'Unbekanntes' }],
      steps: ['Alles mischen.'],
      diet: 'vegan' as const,
      temperature: 'cold' as const,
      tags: [],
    };
    const saved = await saveRecipe(draft, { inbox: true });
    expect(saved.inbox).toBe(true);
    expect(saved.issues).toContain('unmatched-ingredients');

    await saveRecipe({ ...draft, id: saved.id, ingredients: [{ raw: '1 Zwiebel', name: 'Zwiebel', ingredientId: 'onion' }] }, { inbox: false });
    const after = await repos.recipes.get(saved.id);
    expect(after?.inbox).toBeFalsy();
    expect(after?.issues).toBeUndefined();
  });

  it('keeps unknown fields of stored records', async () => {
    const saved = await saveRecipe({ title: 'A', language: 'de', servings: 1, ingredients: [], steps: [], diet: 'vegan', temperature: 'hot', tags: [] });
    await repos.recipes.patch(saved.id, { futureField: 42 } as never);
    await saveRecipe({ ...saved, title: 'B' });
    const after = (await repos.recipes.get(saved.id)) as unknown as Record<string, unknown>;
    expect(after.title).toBe('B');
    expect(after.futureField).toBe(42);
  });
});
