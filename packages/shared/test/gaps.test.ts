import { describe, expect, it } from 'vitest';
import {
  gapCounts,
  gapRegistry,
  gapRows,
  mergeRecords,
  parseCollectionFile,
  recipeGaps,
  serializeCollectionFile,
  withGapDismissed,
  type GapContext,
  type Recipe,
} from '../src';

const ctx: GapContext = { cuisineIds: new Set(['italian', 'german']) };

/** A self-written recipe without any gap. */
function complete(extra: Partial<Recipe> = {}): Recipe {
  return {
    id: 'r1',
    updatedAt: '2026-12-22T10:00:00.000Z',
    updatedBy: 'dev-a',
    title: 'Tomatennudeln',
    language: 'de',
    image: 'images/r1-abc.webp',
    imageThumb: 'images/r1-abc-thumb.webp',
    servings: 2,
    ingredients: [
      { raw: '200 g Nudeln', name: 'Nudeln', ingredientId: 'pasta', amount: 200, unit: 'g' },
      { raw: '1 Dose Tomaten', name: 'Tomaten', ingredientId: 'canned-tomatoes', amount: 1, unit: 'Dose' },
    ],
    steps: ['Nudeln kochen.', 'Tomaten dazugeben.'],
    diet: 'vegan',
    cuisine: 'italian',
    temperature: 'hot',
    mealType: ['main'],
    tags: [],
    createdAt: '2026-12-01T10:00:00.000Z',
    ...extra,
  };
}

describe('recipeGaps', () => {
  it('finds nothing in a complete recipe', () => {
    expect(recipeGaps(complete(), ctx)).toEqual([]);
  });

  it('finds each gap on its own', () => {
    expect(recipeGaps(complete({ dietUnsure: true }), ctx)).toEqual(['diet']);
    expect(recipeGaps(complete({ dietUnsure: true, dietManual: true }), ctx)).toEqual([]);
    expect(recipeGaps(complete({ cuisine: undefined }), ctx)).toEqual(['cuisine']);
    expect(recipeGaps(complete({ cuisine: '' }), ctx)).toEqual(['cuisine']);
    expect(recipeGaps(complete({ mealType: undefined }), ctx)).toEqual(['mealType']);
    expect(recipeGaps(complete({ mealType: [] }), ctx)).toEqual(['mealType']);
    expect(recipeGaps(complete({ image: undefined, imageThumb: undefined }), ctx)).toEqual(['image']);
    const unmatched = complete();
    unmatched.ingredients = [...unmatched.ingredients, { raw: '1 Prise Zaubersalz', name: 'Zaubersalz', amount: 1, unit: 'Prise' }];
    expect(recipeGaps(unmatched, ctx)).toEqual(['ingredients']);
    const guessed = complete();
    guessed.ingredients = [{ ...guessed.ingredients[0]!, amountUncertain: true }];
    expect(recipeGaps(guessed, ctx)).toEqual(['amount']);
  });

  it('ignores lines without a name (like the editor)', () => {
    const r = complete();
    r.ingredients = [...r.ingredients, { raw: '' }, { raw: 'etwas', name: '  ' }];
    expect(recipeGaps(r, ctx)).toEqual([]);
  });

  it('counts a cuisine that is hidden or no longer exists as missing', () => {
    expect(recipeGaps(complete({ cuisine: 'french' }), ctx)).toEqual(['cuisine']);
  });

  it('lists several gaps in registry order', () => {
    expect(recipeGaps(complete({ image: undefined, cuisine: undefined, dietUnsure: true }), ctx)).toEqual(['diet', 'cuisine', 'image']);
  });

  it('leaves out dismissed gaps, also after the detail was set and removed again', () => {
    const r = complete({ cuisine: undefined, mealType: [], gapsDismissed: ['cuisine'] });
    expect(recipeGaps(r, ctx)).toEqual(['mealType']);
    expect(recipeGaps({ ...r, cuisine: 'german' }, ctx)).toEqual(['mealType']);
    expect(recipeGaps({ ...r, cuisine: undefined }, ctx)).toEqual(['mealType']);
  });

  it('keeps unknown dismissed ids from a newer app version', () => {
    const r = complete({ gapsDismissed: ['time'] });
    expect(withGapDismissed(r, 'cuisine')).toEqual(['time', 'cuisine']);
    expect(withGapDismissed({ gapsDismissed: ['cuisine'] }, 'cuisine')).toEqual(['cuisine']);
    expect(withGapDismissed({}, 'image')).toEqual(['image']);
    expect(recipeGaps(r, ctx)).toEqual([]);
  });

  it('ignores recipes under "Neu importiert" and deleted ones', () => {
    expect(recipeGaps(complete({ inbox: true, cuisine: undefined }), ctx)).toEqual([]);
    expect(recipeGaps(complete({ deleted: true, cuisine: undefined }), ctx)).toEqual([]);
  });

  it('every gap has an id and the registry has the six planned ones', () => {
    expect(gapRegistry.list().map((g) => g.id)).toEqual(['diet', 'cuisine', 'mealType', 'image', 'ingredients', 'amount']);
  });
});

describe('gapRows', () => {
  it('sorts by number of gaps, then by title, and counts per gap', () => {
    const rows = gapRows(
      [
        complete({ id: 'a', title: 'Zwiebelkuchen', cuisine: undefined }),
        complete({ id: 'b', title: 'apfelkuchen', cuisine: undefined }),
        complete({ id: 'c', title: 'Möhrensuppe', cuisine: undefined, image: undefined }),
        complete({ id: 'd', title: 'Fertig' }),
        complete({ id: 'e', title: 'Entwurf', inbox: true, image: undefined }),
      ],
      ctx,
    );
    expect(rows.map((r) => r.recipe.id)).toEqual(['c', 'b', 'a']);
    expect(Object.fromEntries(gapCounts(rows))).toEqual({ cuisine: 3, image: 1 });
  });
});

describe('sync of gapsDismissed', () => {
  it('stays when two versions are merged and the file is written and read again', () => {
    const remote = complete({ gapsDismissed: ['cuisine'], updatedAt: '2026-12-22T11:00:00.000Z', updatedBy: 'dev-b' });
    const local = complete({ updatedAt: '2026-12-22T10:30:00.000Z' });
    const [merged] = mergeRecords([local], [remote]);
    expect(merged!.gapsDismissed).toEqual(['cuisine']);
    const file = parseCollectionFile(serializeCollectionFile({ schemaVersion: 1, records: [merged!] }));
    expect((file.records[0] as Recipe).gapsDismissed).toEqual(['cuisine']);
  });

  it('an old app version that edits with spread keeps the field', () => {
    const stored = complete({ gapsDismissed: ['image'] });
    const editedByOldApp = { ...stored, title: 'Tomatennudeln scharf', updatedAt: '2026-12-22T12:00:00.000Z' };
    const [merged] = mergeRecords([stored], [editedByOldApp]);
    expect(merged).toMatchObject({ title: 'Tomatennudeln scharf', gapsDismissed: ['image'] });
  });
});
