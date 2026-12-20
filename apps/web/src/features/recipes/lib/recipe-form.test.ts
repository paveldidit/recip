import { describe, expect, it } from 'vitest';
import { stepKey, type ImportedRecipe, type Recipe, type RecipeIngredient } from '@recip/shared';
import { t } from '../../../i18n';
import { applyFixedImport, buildDraft, fixImportInput, initialForm, initialStepPhotos, realignStepPhotos, validateForm, type DraftInput, type FormState } from './recipe-form';

// Self-written test recipe.
const stored: Recipe = {
  id: 'r1',
  updatedAt: '0',
  updatedBy: 'dev',
  title: 'Linsensuppe',
  description: 'Schnell und sättigend.',
  sourceUrl: 'https://example.org/linsen',
  sourceName: 'Beispielseite',
  language: 'de',
  image: 'images/r1-a.webp',
  imageThumb: 'images/r1-a-thumb.webp',
  imagePlaceholder: '#abc',
  servings: 4,
  prepTimeMin: 10,
  totalTimeMin: 40,
  ingredients: [
    { raw: '200 g Linsen', name: 'Linsen', amount: 200, unit: 'g', group: 'Suppe' },
    { raw: '1 Zwiebel', name: 'Zwiebel', amount: 1, group: 'Suppe' },
  ],
  ingredientGroups: ['Suppe'],
  steps: ['Zwiebel würfeln.', 'Linsen kochen.', 'Abschmecken.'],
  stepImages: [
    { step: 0, key: stepKey('Zwiebel würfeln.'), image: 'images/r1-s0.webp', imageThumb: 'images/r1-s0-thumb.webp' },
    { step: 1, key: stepKey('Linsen kochen.'), image: 'images/r1-s1.webp', imageThumb: 'images/r1-s1-thumb.webp' },
  ],
  diet: 'vegan',
  dietManual: true,
  cuisine: 'german',
  temperature: 'hot',
  mealType: ['main'],
  tags: ['Suppe', 'Schnell'],
  createdAt: '0',
};

const ings = (r: Recipe): RecipeIngredient[] => r.ingredients;

function draftFor(form: FormState, existing: Recipe | null, over: Partial<DraftInput> = {}) {
  const stepPhotos = realignStepPhotos(initialStepPhotos(existing), form.stepsText, existing);
  return buildDraft({
    id: existing?.id ?? 'new',
    form,
    ingredients: existing ? ings(existing) : [{ raw: '1 Apfel', name: 'Apfel', amount: 1 }],
    derivedDiet: 'vegetarian',
    image: existing?.image ? { image: existing.image, imageThumb: existing.imageThumb!, imagePlaceholder: existing.imagePlaceholder ?? '' } : undefined,
    stepPhotos,
    existing,
    ...over,
  });
}

describe('initialForm', () => {
  it('has defaults for a new recipe', () => {
    expect(initialForm(null)).toEqual({
      title: '',
      description: '',
      servings: '2',
      prepTime: '',
      totalTime: '',
      ingredientsText: '',
      stepsText: '',
      dietManual: false,
      diet: 'vegan',
      cuisine: '',
      temperature: 'hot',
      mealType: [],
      tagsText: '',
      sourceName: '',
      sourceUrl: '',
      language: 'de',
    });
  });

  it('fills the fields of a stored recipe', () => {
    expect(initialForm(stored)).toEqual({
      title: 'Linsensuppe',
      description: 'Schnell und sättigend.',
      servings: '4',
      prepTime: '10',
      totalTime: '40',
      ingredientsText: 'Suppe:\n200 g Linsen\n1 Zwiebel',
      stepsText: 'Zwiebel würfeln.\n\nLinsen kochen.\n\nAbschmecken.',
      dietManual: true,
      diet: 'vegan',
      cuisine: 'german',
      temperature: 'hot',
      mealType: ['main'],
      tagsText: 'Suppe, Schnell',
      sourceName: 'Beispielseite',
      sourceUrl: 'https://example.org/linsen',
      language: 'de',
    });
  });

  it('shows a time of 0 minutes as "0"', () => {
    expect(initialForm({ ...stored, prepTimeMin: 0 }).prepTime).toBe('0');
  });
});

describe('buildDraft', () => {
  it('saves an unchanged stored recipe with the same values', () => {
    const d = draftFor(initialForm(stored), stored);
    expect(d).toEqual({
      id: 'r1',
      title: 'Linsensuppe',
      language: 'de',
      servings: 4,
      ingredients: stored.ingredients,
      steps: stored.steps,
      diet: 'vegan',
      temperature: 'hot',
      tags: ['Suppe', 'Schnell'],
      description: 'Schnell und sättigend.',
      prepTimeMin: 10,
      totalTimeMin: 40,
      ingredientGroups: ['Suppe'],
      dietManual: true,
      cuisine: 'german',
      mealType: ['main'],
      sourceName: 'Beispielseite',
      sourceUrl: 'https://example.org/linsen',
      image: 'images/r1-a.webp',
      imageThumb: 'images/r1-a-thumb.webp',
      imagePlaceholder: '#abc',
      stepImages: stored.stepImages,
    });
  });

  it('clears emptied optional fields of a stored recipe with an explicit undefined', () => {
    const form: FormState = {
      ...initialForm(stored),
      description: '  ',
      prepTime: '',
      totalTime: '',
      dietManual: false,
      cuisine: '',
      mealType: [],
      sourceName: '',
      sourceUrl: ' ',
      tagsText: '',
    };
    const d = draftFor(form, stored, {
      image: undefined,
      ingredients: [{ raw: '200 g Linsen', name: 'Linsen' }],
      stepPhotos: { steps: stored.steps, list: [], orphans: [] },
    });
    const keys = ['description', 'prepTimeMin', 'totalTimeMin', 'ingredientGroups', 'dietManual', 'cuisine', 'mealType', 'sourceName', 'sourceUrl', 'image', 'imageThumb', 'imagePlaceholder', 'stepImages'];
    for (const k of keys) {
      expect(k in d, k).toBe(true);
      expect((d as unknown as Record<string, unknown>)[k], k).toBeUndefined();
    }
    // required fields stay set; manual diet off → derived diet
    expect(d.tags).toEqual([]);
    expect(d.diet).toBe('vegetarian');
  });

  it('leaves empty optional fields out for a new recipe', () => {
    const form: FormState = { ...initialForm(null), title: ' Apfelmus ', stepsText: 'Kochen.' };
    const d = draftFor(form, null);
    expect(d).toEqual({
      id: 'new',
      title: 'Apfelmus',
      language: 'de',
      servings: 2,
      ingredients: [{ raw: '1 Apfel', name: 'Apfel', amount: 1 }],
      steps: ['Kochen.'],
      diet: 'vegetarian',
      temperature: 'hot',
      tags: [],
    });
  });

  it('leaves out an optional field that the stored recipe did not have either', () => {
    const { description: _d, ...withoutDescription } = stored;
    const d = draftFor({ ...initialForm(stored), description: '' }, withoutDescription as Recipe);
    expect('description' in d).toBe(false);
  });

  it('does not copy fields the form does not know (saveRecipe merges with the stored record)', () => {
    const withExtra = { ...stored, futureField: 42, inbox: true, issues: ['x'] } as Recipe;
    const d = draftFor(initialForm(withExtra), withExtra) as unknown as Record<string, unknown>;
    expect('futureField' in d).toBe(false);
    expect('inbox' in d).toBe(false);
    expect('issues' in d).toBe(false);
    expect('createdAt' in d).toBe(false);
  });

  it('keeps a manual diet, rounds servings and parses times and tags', () => {
    const form: FormState = { ...initialForm(stored), servings: '2,5 Portionen', prepTime: '1 Std. 20 Min.', totalTime: '0', tagsText: 'a; b,\nc' };
    const d = draftFor(form, stored);
    expect(d.diet).toBe('vegan');
    expect(d.servings).toBe(3);
    expect(d.prepTimeMin).toBe(80);
    // 0 minutes counts as filled and is saved
    expect(d.totalTimeMin).toBe(0);
    expect(d.tags).toEqual(['a', 'b', 'c']);
  });

  it('collects ingredient groups in order without duplicates', () => {
    const d = draftFor(initialForm(stored), stored, {
      ingredients: [
        { raw: 'a', name: 'a', group: 'Teig' },
        { raw: 'b', name: 'b' },
        { raw: 'c', name: 'c', group: 'Belag' },
        { raw: 'd', name: 'd', group: 'Teig' },
      ],
    });
    expect(d.ingredientGroups).toEqual(['Teig', 'Belag']);
  });
});

describe('step photos', () => {
  it('starts with the photos of the stored steps', () => {
    const s = initialStepPhotos(stored);
    expect(s.steps).toEqual(stored.steps);
    expect(s.list.map((p) => [p.step, p.image])).toEqual([
      [0, 'images/r1-s0.webp'],
      [1, 'images/r1-s1.webp'],
    ]);
    expect(s.orphans).toEqual([]);
    expect(initialStepPhotos(null)).toEqual({ steps: [], list: [], orphans: [] });
  });

  it('finds a photo by its key when the steps were reordered elsewhere, and keeps photos past the end as orphans', () => {
    const r: Recipe = {
      ...stored,
      steps: ['Linsen kochen.', 'Zwiebel würfeln.'],
      stepImages: [
        { step: 0, key: stepKey('Zwiebel würfeln.'), image: 'z', imageThumb: 'zt' },
        { step: 5, image: 'far', imageThumb: 'fart' },
      ],
    };
    const s = initialStepPhotos(r);
    expect(s.list).toEqual([{ step: 1, key: stepKey('Zwiebel würfeln.'), image: 'z', imageThumb: 'zt' }]);
    expect(s.orphans.map((p) => p.image)).toEqual(['far']);
  });

  it('moves photos along when the steps are reordered and saves them with the new index and key', () => {
    const form = { ...initialForm(stored), stepsText: 'Linsen kochen.\n\nZwiebel würfeln.\n\nAbschmecken.' };
    const s = realignStepPhotos(initialStepPhotos(stored), form.stepsText);
    expect(s.list.map((p) => [p.step, p.image])).toEqual([
      [0, 'images/r1-s1.webp'],
      [1, 'images/r1-s0.webp'],
    ]);
    const d = draftFor(form, stored, { stepPhotos: s });
    expect(d.stepImages).toEqual([
      { step: 0, key: stepKey('Linsen kochen.'), image: 'images/r1-s1.webp', imageThumb: 'images/r1-s1-thumb.webp' },
      { step: 1, key: stepKey('Zwiebel würfeln.'), image: 'images/r1-s0.webp', imageThumb: 'images/r1-s0-thumb.webp' },
    ]);
  });

  it('turns the photo of a deleted step into an orphan, which is not saved', () => {
    const form = { ...initialForm(stored), stepsText: 'Linsen kochen.\n\nAbschmecken.' };
    const s = realignStepPhotos(initialStepPhotos(stored), form.stepsText);
    expect(s.list.map((p) => [p.step, p.image])).toEqual([[0, 'images/r1-s1.webp']]);
    expect(s.orphans.map((p) => p.image)).toEqual(['images/r1-s0.webp']);
    const d = draftFor(form, stored, { stepPhotos: s });
    expect(d.stepImages?.map((p) => p.image)).toEqual(['images/r1-s1.webp']);
  });

  it('returns the same state when the steps did not change', () => {
    const s = initialStepPhotos(stored);
    expect(realignStepPhotos(s, initialForm(stored).stepsText)).toBe(s);
  });

  // Decision 238: the stored steps stay as they are while the steps text is unchanged.
  it('keeps a stored single step with a list marker when the steps text is unchanged', () => {
    const photo = { step: 0, key: stepKey('1. Alles mischen.'), image: 'images/r1-s0.webp', imageThumb: 'images/r1-s0-thumb.webp' };
    const r: Recipe = { ...stored, steps: ['1. Alles mischen.'], stepImages: [photo] };
    const s = realignStepPhotos(initialStepPhotos(r), initialForm(r).stepsText, r);
    expect(s.orphans).toEqual([]);
    const d = draftFor(initialForm(r), r);
    expect(d.steps).toEqual(['1. Alles mischen.']);
    expect(d.stepImages?.map((p) => p.image)).toEqual(['images/r1-s0.webp']);
    expect(fixImportInput(initialForm(r), r).steps).toEqual(['1. Alles mischen.']);
  });

  it('parses a changed steps text again', () => {
    const r: Recipe = { ...stored, steps: ['1. Alles mischen.'], stepImages: [] };
    expect(draftFor({ ...initialForm(r), stepsText: '1. Neu' }, r).steps).toEqual(['Neu']);
  });
});

describe('validateForm', () => {
  const ok: FormState = { ...initialForm(null), title: 'A', stepsText: 'Kochen.' };
  const one: RecipeIngredient[] = [{ raw: '1 Apfel', name: 'Apfel' }];

  it('accepts a complete form', () => {
    expect(validateForm(ok, one)).toEqual({});
    expect(validateForm({ ...ok, servings: '4 Portionen', prepTime: '1,5 h', totalTime: 'ca. 45 Min.', sourceUrl: ' https://example.org ' }, one)).toEqual({});
  });

  it('reports every failing field', () => {
    const bad: FormState = { ...ok, title: '  ', servings: 'viele', prepTime: 'lang', totalTime: '10 Tage', stepsText: '\n\n', sourceUrl: 'example.org' };
    expect(validateForm(bad, [])).toEqual({
      title: t.recipes.errTitle,
      servings: t.recipes.errServings,
      prepTime: t.recipes.errTime,
      totalTime: t.recipes.errTime,
      ingredientsText: t.recipes.errIngredients,
      stepsText: t.recipes.errSteps,
      sourceUrl: t.recipes.errUrl,
    });
  });

  it('treats empty servings as not a number and below 1 as too few', () => {
    expect(validateForm({ ...ok, servings: '' }, one)).toEqual({ servings: t.recipes.errServings });
    expect(validateForm({ ...ok, servings: '0' }, one)).toEqual({ servings: t.recipes.errServingsMin });
    expect(validateForm({ ...ok, servings: '0,5' }, one)).toEqual({ servings: t.recipes.errServingsMin });
  });

  it('allows empty times and links, but not non-http links', () => {
    expect(validateForm({ ...ok, prepTime: ' ', totalTime: '', sourceUrl: '  ' }, one)).toEqual({});
    expect(validateForm({ ...ok, sourceUrl: 'ftp://example.org' }, one)).toEqual({ sourceUrl: t.recipes.errUrl });
  });
});

describe('fix with AI', () => {
  it('builds the input from the form', () => {
    expect(fixImportInput(initialForm(stored), stored)).toEqual({
      title: 'Linsensuppe',
      language: 'de',
      ingredients: [
        { text: '200 g Linsen', group: 'Suppe' },
        { text: '1 Zwiebel', group: 'Suppe' },
      ],
      steps: stored.steps,
      extractor: 'url',
      description: 'Schnell und sättigend.',
      servings: 4,
      prepTimeMin: 10,
      totalTimeMin: 40,
    } satisfies ImportedRecipe);
  });

  it('leaves out empty, unreadable and zero values and uses "?" for a missing title', () => {
    const form: FormState = { ...initialForm(null), servings: 'viele', prepTime: '0', totalTime: 'lang', stepsText: 'a\nb' };
    expect(fixImportInput(form, null)).toEqual({ title: '?', language: 'de', ingredients: [], steps: ['a', 'b'], extractor: 'ocr' });
    expect(fixImportInput({ ...form, servings: '0' }, { ...stored, sourceUrl: undefined } as Recipe).extractor).toBe('ocr');
    expect('servings' in fixImportInput({ ...form, servings: '0' }, null)).toBe(false);
  });

  it('takes over the answer and keeps fields the answer leaves out', () => {
    const before: FormState = { ...initialForm(stored), language: 'en', cuisine: 'german' };
    const fixed: ImportedRecipe = {
      title: 'Linsensuppe mit Zwiebeln',
      language: 'de',
      ingredients: [{ text: '200 g Linsen', group: 'Suppe:' }, { text: 'Salz' }],
      steps: ['Kochen.', 'Würzen.'],
      extractor: 'url',
      servings: 0,
    };
    expect(applyFixedImport(before, fixed)).toEqual({
      ...before,
      title: 'Linsensuppe mit Zwiebeln',
      ingredientsText: 'Suppe:\n200 g Linsen\nSalz',
      stepsText: 'Kochen.\n\nWürzen.',
      language: 'de',
    });
    const full = applyFixedImport(before, { ...fixed, description: 'Neu', servings: 3, prepTimeMin: 5, totalTimeMin: 25 });
    expect([full.description, full.servings, full.prepTime, full.totalTime]).toEqual(['Neu', '3', '5', '25']);
  });
});
