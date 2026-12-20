import { describe, expect, it } from 'vitest';
import type { ImportedRecipe } from '@recip/shared';
import { AI_ISSUE } from '../../../services/ai';
import type { ClassifiedLine } from '../../../services/import-lib/classify-lines';
import {
  applyLines,
  emptyScreenshotForm,
  fromAi,
  fromRecognition,
  screenshotSaveInput,
  setLineKind,
  setPhotoStep,
  splitSteps,
  typeTitle,
  updateSteps,
  type PreparedPhoto,
  type ScreenshotForm,
} from './screenshot-form';

// Invented recipe, as "Zeilen zuordnen" would show it.
const lines: ClassifiedLine[] = [
  { text: 'Erfundene Linsenpfanne', kind: 'title' },
  { text: '200 g rote Linsen', kind: 'ingredient' },
  { text: '½ TL Salz', kind: 'ingredient', uncertain: true },
  { text: 'Zubereitung', kind: 'ignore' },
  { text: '1. Die Linsen gründlich waschen.', kind: 'step' },
  { text: '2. Die Zwiebel fein würfeln.', kind: 'step' },
  { text: '3. Alles zusammen 10 Minuten kochen.', kind: 'step' },
];

let n = 0;
function photo(anchor?: string): PreparedPhoto {
  n++;
  return { id: `p${n}`, url: `blob:${n}`, page: 0, region: { x: 0, y: 0, w: 1, h: 0.2 }, blob: new Blob([String(n)]), ...(anchor ? { anchor } : {}) };
}

const steps = (f: ScreenshotForm) => f.found.map((p) => p.step);

describe('fromRecognition', () => {
  it('fills title, servings, ingredients with "Menge geraten" and steps from the lines', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines, servings: 3 }, []);
    expect(f.lines).toBe(lines);
    expect(f.title).toBe('Erfundene Linsenpfanne');
    expect(f.unsureTitle).toBeUndefined();
    expect(f.servings).toBe(3);
    expect(f.recognizedServings).toBe(3);
    expect(f.ingredientsText).toBe('200 g rote Linsen\n½ TL Salz');
    expect(f.guessedLines).toEqual(['½ TL Salz']);
    expect(f.stepsText).toBe('Die Linsen gründlich waschen.\nDie Zwiebel fein würfeln.\nAlles zusammen 10 Minuten kochen.');
    expect(f.found).toEqual([]);
    expect(f.foundAuto).toBe(false);
  });

  it('uses 2 servings when none were recognised', () => {
    const f = fromRecognition({ ...emptyScreenshotForm(), servings: 5, recognizedServings: 5 }, { lines }, []);
    expect(f.servings).toBe(2);
    expect(f.recognizedServings).toBeUndefined();
  });

  it('places photos by the text below them; one without a clear step gets none (decisions 189, 193)', () => {
    const photos = [photo('Alles parat?'), photo('Alles zusammen 10 Minuten'), photo('Die Linsen gründlich')];
    const f = fromRecognition(emptyScreenshotForm(), { lines }, photos);
    expect(steps(f)).toEqual([undefined, 2, 0]);
    expect(f.foundAuto).toBe(true);
    expect(f.found[1]).toMatchObject({ id: photos[1]!.id, url: photos[1]!.url, blob: photos[1]!.blob });
  });

  it('places photos without text below them by number, only when it fits', () => {
    expect(steps(fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo()]))).toEqual([0, 1, 2]);
    // one more: the first is the recipe photo above the title
    expect(steps(fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo(), photo()]))).toEqual([undefined, 0, 1, 2]);
    const f = fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo()]);
    expect(steps(f)).toEqual([undefined, undefined]);
    expect(f.foundAuto).toBe(false);
  });

  it('replaces the photos of an earlier recognition', () => {
    const first = fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo()]);
    const again = fromRecognition(first, { lines }, [photo()]);
    expect(again.found.map((p) => p.id)).toEqual([`p${n}`]);
  });

  it('keeps a title from before when the lines have none, and marks a misread title', () => {
    const noTitle = lines.map((l) => (l.kind === 'title' ? { ...l, kind: 'ignore' as const } : l));
    expect(fromRecognition(typeTitle(emptyScreenshotForm(), 'Getippt'), { lines: noTitle }, []).title).toBe('Getippt');
    const misread = [{ text: 'Erfundene Linsenpfanne', kind: 'title' as const, textUncertain: true }, ...lines.slice(1)];
    const f = fromRecognition(emptyScreenshotForm(), { lines: misread }, []);
    expect(f.unsureTitle).toBe('Erfundene Linsenpfanne');
    expect(f.title).toBe(f.unsureTitle);
  });
});

describe('title of a new recognition (decision 240)', () => {
  const noTitle = lines.map((l) => (l.kind === 'title' ? { ...l, kind: 'ignore' as const } : l));
  const other = [{ text: 'Erfundener Bohneneintopf', kind: 'title' as const }, ...lines.slice(1)];

  it('drops the title of an earlier recognition when the new one has none', () => {
    const first = fromRecognition(emptyScreenshotForm(), { lines }, []);
    expect(first.title).toBe('Erfundene Linsenpfanne');
    const again = fromRecognition(first, { lines: noTitle }, []);
    expect(again.title).toBe('');
    expect(screenshotSaveInput(again)).toEqual({ error: 'needTitle' });
  });

  it('keeps a typed title when the new recognition has none', () => {
    const typed = typeTitle(fromRecognition(emptyScreenshotForm(), { lines }, []), 'Von Hand');
    expect(fromRecognition(typed, { lines: noTitle }, []).title).toBe('Von Hand');
  });

  it('takes the title of the new recognition', () => {
    const first = fromRecognition(emptyScreenshotForm(), { lines }, []);
    const again = fromRecognition(first, { lines: other }, []);
    expect(again.title).toBe('Erfundener Bohneneintopf');
    expect(again.titleTyped).toBe(false);
  });

  it('treats the AI answer the same way', () => {
    const recipe: ImportedRecipe = { title: '', extractor: 'ai', ingredients: [{ text: '1 Zwiebel' }], steps: ['Braten.'] };
    const first = fromRecognition(emptyScreenshotForm(), { lines }, []);
    expect(fromAi(first, recipe, []).title).toBe('');
    expect(fromAi(typeTitle(first, 'Von Hand'), recipe, []).title).toBe('Von Hand');
    expect(fromAi(typeTitle(first, 'Von Hand'), { ...recipe, title: 'Erfundene KI-Pfanne' }, []).title).toBe('Erfundene KI-Pfanne');
  });
});

describe('line kinds and step edits', () => {
  it('rebuilds the texts when a line changes its kind; photos stay with their steps (decision 140)', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo()]);
    const g = setLineKind(f, 5, 'ignore'); // "Die Zwiebel fein würfeln." is no step any more
    expect(splitSteps(g.stepsText)).toEqual(['Die Linsen gründlich waschen.', 'Alles zusammen 10 Minuten kochen.']);
    expect(steps(g)).toEqual([0, undefined, 1]);
    expect(g.foundSteps).toEqual(splitSteps(g.stepsText));
    const h = setLineKind(g, 1, 'ignore');
    expect(h.ingredientsText).toBe('½ TL Salz');
    expect(h.guessedLines).toEqual(['½ TL Salz']);
  });

  it('a title line turned into "ignore" keeps the title (the lines have none then)', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines }, []);
    expect(setLineKind(f, 0, 'ignore').title).toBe('Erfundene Linsenpfanne');
  });

  it('applyLines overwrites texts edited by hand', () => {
    const f = { ...fromRecognition(emptyScreenshotForm(), { lines }, []), ingredientsText: 'von Hand' };
    expect(applyLines(f, lines).ingredientsText).toBe('200 g rote Linsen\n½ TL Salz');
  });

  it('a step inserted by hand moves the photos along', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo()]);
    const g = updateSteps(f, `Den Topf holen.\n${f.stepsText}`);
    expect(g.stepsText.startsWith('Den Topf holen.\n')).toBe(true);
    expect(steps(g)).toEqual([1, 2, 3]);
  });

  it('one photo per step: choosing a step takes it from the other photo', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo()]);
    const [a, b] = f.found;
    const g = setPhotoStep(f, a!.id, 1);
    expect(steps(g)).toEqual([1, undefined, 2]);
    expect(steps(setPhotoStep(g, b!.id, undefined))).toEqual([1, undefined, 2]);
    expect(steps(setPhotoStep(g, a!.id, undefined))).toEqual([undefined, undefined, 2]);
  });
});

describe('fromAi', () => {
  const recipe: ImportedRecipe = {
    title: 'Erfundene KI-Pfanne',
    extractor: 'ai',
    servings: 4,
    ingredients: [{ text: '1 Zwiebel' }, { text: '1 EL Öl' }],
    steps: ['Zwiebel schneiden.', 'Braten.'],
  };

  it('takes the texts of the AI, without line assignment or guessed amounts', () => {
    const before = fromRecognition(emptyScreenshotForm(), { lines }, []);
    const f = fromAi(before, recipe, [photo(), photo()]);
    expect(f.aiRecipe).toBe(recipe);
    expect(f.lines).toEqual([]);
    expect(f.title).toBe('Erfundene KI-Pfanne');
    expect(f.unsureTitle).toBeUndefined();
    expect(f.servings).toBe(4);
    expect(f.recognizedServings).toBe(4);
    expect(f.ingredientsText).toBe('1 Zwiebel\n1 EL Öl');
    expect(f.guessedLines).toEqual([]);
    expect(f.stepsText).toBe('Zwiebel schneiden.\nBraten.');
    expect(steps(f)).toEqual([0, 1]);
    expect(f.foundSteps).toEqual(['Zwiebel schneiden.', 'Braten.']);
  });

  it('uses 2 servings when the AI found none', () => {
    const { servings: _s, ...noServings } = recipe;
    expect(fromAi(emptyScreenshotForm(), noServings, []).servings).toBe(2);
  });
});

describe('screenshotSaveInput', () => {
  it('asks for a title and for some content', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines }, []);
    expect(screenshotSaveInput({ ...f, title: '  ' })).toEqual({ error: 'needTitle' });
    expect(screenshotSaveInput({ ...f, ingredientsText: ' \n', stepsText: '\n ' })).toEqual({ error: 'needContent' });
    expect(screenshotSaveInput({ ...f, ingredientsText: '' }).error).toBeUndefined();
  });

  it('keeps "Menge geraten" only on unchanged lines and photos only on existing steps', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines, servings: 3 }, [photo(), photo(), photo()]);
    const edited = updateSteps({ ...f, ingredientsText: ' 200 g rote Linsen \n½ TL Salz\n\n1 Prise Pfeffer' }, 'Die Linsen gründlich waschen.\n\nDie Zwiebel fein würfeln.');
    const r = screenshotSaveInput(edited);
    if (r.error !== undefined) throw new Error(r.error);
    expect(r.input).toEqual({
      title: 'Erfundene Linsenpfanne',
      servings: 3,
      ingredients: [{ text: '200 g rote Linsen' }, { text: '½ TL Salz', amountUncertain: true }, { text: '1 Prise Pfeffer' }],
      steps: ['Die Linsen gründlich waschen.', 'Die Zwiebel fein würfeln.'],
      stepImages: [
        { step: 0, blob: f.found[0]!.blob },
        { step: 1, blob: f.found[1]!.blob },
      ],
    });
  });

  it('drops a photo whose step index lies past the steps', () => {
    const f = fromRecognition(emptyScreenshotForm(), { lines }, [photo(), photo(), photo()]);
    const r = screenshotSaveInput({ ...f, stepsText: 'Nur ein Schritt.' });
    if (r.error !== undefined) throw new Error(r.error);
    expect(r.input.stepImages).toEqual([{ step: 0, blob: f.found[0]!.blob }]);
  });

  it('an AI recipe is the base and gets the AI review hint', () => {
    const recipe: ImportedRecipe = { title: 'KI', extractor: 'ai', ingredients: [{ text: '1 Zwiebel' }], steps: ['Braten.'] };
    const r = screenshotSaveInput(fromAi(emptyScreenshotForm(), recipe, []));
    if (r.error !== undefined) throw new Error(r.error);
    expect(r.input.base).toBe(recipe);
    expect(r.input.extraIssues).toEqual([AI_ISSUE]);
    expect(r.input.title).toBe('KI');
  });
});
