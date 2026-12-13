import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from '../src/data/db';
import { initDevice } from '../src/data/device';
import { buildDraft, initialForm, initialStepPhotos } from '../src/features/recipes/lib/recipe-form';
import { repos } from '../src/repositories';
import { saveRecipe } from '../src/services/recipes';

describe('editor draft saved through saveRecipe', () => {
  beforeEach(async () => {
    resetDb();
    await initDevice();
  });

  it('clears an emptied optional field and keeps fields the editor does not know', async () => {
    const saved = await saveRecipe({
      title: 'Ofengemüse',
      description: 'Alles aufs Blech.',
      cuisine: 'german',
      mealType: ['main'],
      language: 'de',
      servings: 2,
      ingredients: [{ raw: '1 Zwiebel', name: 'Zwiebel', ingredientId: 'onion' }],
      steps: ['Backen.'],
      diet: 'vegan',
      temperature: 'hot',
      tags: [],
    });
    await repos.recipes.patch(saved.id, { futureField: 'bleibt' } as never);
    const existing = (await repos.recipes.get(saved.id))!;

    const form = { ...initialForm(existing), description: '', cuisine: '', title: 'Ofengemüse vom Blech' };
    await saveRecipe(
      buildDraft({ id: existing.id, form, ingredients: existing.ingredients, derivedDiet: 'vegan', image: undefined, stepPhotos: initialStepPhotos(existing), existing }),
    );

    const after = (await repos.recipes.get(saved.id)) as unknown as Record<string, unknown>;
    expect(after.title).toBe('Ofengemüse vom Blech');
    expect(after.description).toBeUndefined();
    expect(after.cuisine).toBeUndefined();
    expect(after.mealType).toEqual(['main']);
    expect(after.futureField).toBe('bleibt');
    expect(after.createdAt).toBe(saved.createdAt);
  });
});
