import { describe, expect, it } from 'vitest';
import {
  addDays,
  entryServings,
  mergeRecords,
  parseCollectionFile,
  planByDay,
  serializeCollectionFile,
  shoppingFromPlan,
  slotOf,
  suggestedSlot,
  toDateKey,
  weekDays,
  weekStart,
  type MealPlanEntry,
  type Recipe,
} from '../src';

function recipe(id: string, extra: Partial<Recipe> = {}): Recipe {
  return {
    id,
    updatedAt: '2026-12-22T10:00:00.000Z',
    updatedBy: 'dev-a',
    title: `Rezept ${id}`,
    language: 'de',
    servings: 2,
    ingredients: [
      { raw: '200 g Nudeln', name: 'Nudeln', ingredientId: 'pasta', amount: 200, unit: 'g' },
      { raw: '1–2 Zwiebeln', name: 'Zwiebeln', ingredientId: 'onion', amount: 1, amountMax: 2 },
      { raw: 'Salz', name: 'Salz', ingredientId: 'salt' },
    ],
    steps: ['Kochen.'],
    diet: 'vegan',
    cuisine: 'italian',
    temperature: 'hot',
    mealType: ['main'],
    tags: [],
    createdAt: '2026-12-01T10:00:00.000Z',
    ...extra,
  };
}

function entry(id: string, extra: Partial<MealPlanEntry>): MealPlanEntry {
  return { id, updatedAt: '2026-12-22T10:00:00.000Z', updatedBy: 'dev-a', date: '2026-12-22', slot: 'dinner', ...extra };
}

describe('week arithmetic', () => {
  it('starts the week on Monday', () => {
    expect(weekStart('2026-12-22')).toBe('2026-12-21'); // Tuesday → Monday
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    expect(weekStart('2026-12-27')).toBe('2026-12-21'); // Sunday belongs to the week before
    expect(weekStart('2027-01-01')).toBe('2026-12-28'); // across the year
  });

  it('lists seven days, also across months and daylight saving', () => {
    expect(weekDays('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(weekDays('2027-03-22').at(-1)).toBe('2027-03-28');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29'); // the day the clocks change
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24');
  });

  it('uses the local day, not UTC', () => {
    expect(toDateKey(new Date(2026, 11, 22, 0, 30))).toBe('2026-12-22');
    expect(toDateKey(new Date(2026, 11, 22, 23, 59))).toBe('2026-12-22');
  });

  it('suggests the next meal by the clock', () => {
    expect(suggestedSlot(new Date(2026, 11, 22, 7))).toBe('breakfast');
    expect(suggestedSlot(new Date(2026, 11, 22, 11))).toBe('lunch');
    expect(suggestedSlot(new Date(2026, 11, 22, 18))).toBe('dinner');
  });
});

describe('planByDay', () => {
  it('sorts entries into day and meal, in the order they were added', () => {
    const days = weekDays('2026-12-21');
    const plan = planByDay(
      [
        entry('b', { date: '2026-12-22', slot: 'lunch', order: 2 }),
        entry('a', { date: '2026-12-22', slot: 'lunch', order: 1 }),
        entry('c', { date: '2026-12-23', slot: 'breakfast' }),
        entry('gone', { date: '2026-12-23', slot: 'breakfast', deleted: true }),
        entry('other-week', { date: '2026-12-30' }),
        entry('future', { date: '2026-12-24', slot: 'snack' }),
      ],
      days,
    );
    expect(plan.get('2026-12-22')!.lunch.map((e) => e.id)).toEqual(['a', 'b']);
    expect(plan.get('2026-12-23')!.breakfast.map((e) => e.id)).toEqual(['c']);
    expect(plan.get('2026-12-24')!.dinner.map((e) => e.id)).toEqual(['future']);
    expect([...plan.keys()]).toEqual(days);
    expect(slotOf({ slot: undefined })).toBe('dinner');
  });
});

describe('shoppingFromPlan', () => {
  const recipes = new Map([
    ['r1', recipe('r1')],
    ['r2', recipe('r2', { servings: 4, ingredients: [{ raw: '1 kg Kartoffeln', name: 'Kartoffeln', ingredientId: 'potato', amount: 1, unit: 'kg' }] })],
  ]);
  const name = (ing: { name?: string; raw: string }) => ing.name ?? ing.raw;

  it('scales each recipe to the servings of its entry', () => {
    const lines = shoppingFromPlan(
      [entry('e1', { recipeId: 'r1', servings: 4 }), entry('e2', { recipeId: 'r2' })],
      recipes,
      { name, skip: (i) => i.ingredientId === 'salt' },
    );
    expect(lines).toEqual([
      { text: 'Nudeln', recipeId: 'r1', ingredientId: 'pasta', amount: 400, unit: 'g' },
      { text: 'Zwiebeln', recipeId: 'r1', ingredientId: 'onion', amount: 2, amountMax: 4 },
      { text: 'Kartoffeln', recipeId: 'r2', ingredientId: 'potato', amount: 1, unit: 'kg' },
    ]);
  });

  it('keeps the order of the plan and skips text entries and missing recipes', () => {
    const lines = shoppingFromPlan(
      [
        entry('late', { recipeId: 'r2', date: '2026-12-24' }),
        entry('text', { text: 'Reste', date: '2026-12-22' }),
        entry('gone', { recipeId: 'deleted-recipe', date: '2026-12-22' }),
        entry('early', { recipeId: 'r1', date: '2026-12-22', slot: 'breakfast', servings: 1 }),
      ],
      recipes,
      { name },
    );
    expect(lines.map((l) => `${l.recipeId} ${l.text} ${l.amount ?? ''}`)).toEqual([
      'r1 Nudeln 100',
      'r1 Zwiebeln 0.5',
      'r1 Salz ',
      'r2 Kartoffeln 1',
    ]);
  });

  it('uses the recipe servings when the entry has none', () => {
    expect(entryServings({}, { servings: 3 })).toBe(3);
    expect(entryServings({ servings: 5 }, { servings: 3 })).toBe(5);
  });
});

describe('meal plan records in the sync', () => {
  it('keeps entries both phones add at the same time, one record each', () => {
    const a = [entry('from-a', { recipeId: 'r1', updatedBy: 'dev-a' })];
    const b = [entry('from-b', { text: 'Essen gehen', updatedBy: 'dev-b', updatedAt: '2026-12-22T10:00:01.000Z' })];
    expect(mergeRecords(a, b).map((e) => e.id)).toEqual(['from-a', 'from-b']);
  });

  it('takes the newer move or servings change of the same entry, and a delete wins over an older edit', () => {
    const moved = entry('e', { recipeId: 'r1', date: '2026-12-24', updatedAt: '2026-12-22T11:00:00.000Z', updatedBy: 'dev-a' });
    const servings = entry('e', { recipeId: 'r1', servings: 4, updatedAt: '2026-12-22T10:30:00.000Z', updatedBy: 'dev-b' });
    expect(mergeRecords([moved], [servings])[0]).toMatchObject({ date: '2026-12-24' });
    const deleted = { ...moved, deleted: true, updatedAt: '2026-12-22T12:00:00.000Z' };
    expect(mergeRecords([servings], [deleted])[0]!.deleted).toBe(true);
  });

  it('keeps fields an older or newer app version does not know', () => {
    const withExtra = { ...entry('e', { recipeId: 'r1' }), futureField: { a: 1 } } as MealPlanEntry;
    const file = parseCollectionFile(serializeCollectionFile({ schemaVersion: 1, records: [withExtra] }));
    expect(mergeRecords([], file.records)[0]).toMatchObject({ futureField: { a: 1 } });
  });
});
