import { beforeEach, describe, expect, it } from 'vitest';
import { resolveStepImages, type ImportedRecipe } from '@recip/shared';
import { initDevice } from '../data/device';
import { resetDb } from '../data/db';
import { assembleRecipe, classifyLines } from './import-lib/classify-lines';
import { linkWithScreenshots, OCR_ISSUE, PARTIAL_STEPS_ISSUE, saveLinkWithScreenshots } from './import';
import { setImageService, type ImageService } from './images';

let n = 0;
let fromUrl: string[] = [];
const fake: ImageService = {
  async saveRecipeImage(id) {
    const h = `b${++n}`;
    return { image: `${id}-${h}.webp`, imageThumb: `${id}-${h}-thumb.webp`, imagePlaceholder: '' };
  },
  async saveRecipeImageFromUrl(id, url) {
    fromUrl.push(url);
    const h = `u${++n}`;
    return { image: `${id}-${h}.webp`, imageThumb: `${id}-${h}-thumb.webp`, imagePlaceholder: '' };
  },
  async discardImages() {},
};

// Invented recipe, shaped like a share page that shows only the first steps.
const link: ImportedRecipe = {
  title: 'Erfundene Ofenbowl',
  extractor: 'kptncook',
  sourceUrl: 'https://example.org/r/invented-5',
  ingredients: [{ text: '250 g Süßkartoffel' }, { text: '1 Zwiebel' }],
  steps: ['Den Backofen auf 200 °C vorheizen.', 'Die Süßkartoffel schälen und würfeln.'],
  stepImages: [{ step: 1, url: 'https://example.org/img/step-2.jpg' }],
  warnings: ['partial-steps', 'other-warning'],
};

const shots = ['2. Die Susskartoffel schalen und wurfeln.', '3. Die Zwiebel in Ringe schneiden.', '4. Alles 25 Minuten im Ofen backen.'];

beforeEach(async () => {
  resetDb();
  await initDevice();
  n = 0;
  fromUrl = [];
  setImageService(fake);
});

describe('linkWithScreenshots', () => {
  it('appends the new steps, drops partial-steps and asks for an OCR check', () => {
    const plan = linkWithScreenshots(link, shots);
    expect(plan.appended).toBe(2);
    expect(plan.imported.steps).toEqual([...link.steps, 'Die Zwiebel in Ringe schneiden.', 'Alles 25 Minuten im Ofen backen.']);
    expect(plan.imported.warnings).toEqual(['other-warning']);
    expect(plan.imported.ingredients).toBe(link.ingredients);
    expect(plan.imported.stepImages).toEqual(link.stepImages);
    expect(plan.options.extraIssues).toEqual([OCR_ISSUE]);
  });

  it('is the plain link import when no step is new', () => {
    const plan = linkWithScreenshots(link, ['Die Süßkartoffel schälen und würfeln.']);
    expect(plan.appended).toBe(0);
    expect(plan.imported).toBe(link);
    expect(plan.options).toEqual({});
  });

  it('gives screenshot photos to appended steps only, when their number fits', () => {
    const photos = [new Blob(['a']), new Blob(['b']), new Blob(['c'])];
    const plan = linkWithScreenshots(link, shots, photos);
    // photo 1 belongs to the repeated step 2 (the link has its own photo there)
    expect(plan.options.stepImageBlobs).toEqual([
      { step: 2, blob: photos[1] },
      { step: 3, blob: photos[2] },
    ]);
    expect(linkWithScreenshots(link, shots, photos.slice(0, 2)).options.stepImageBlobs).toBeUndefined();
  });

  it('places photos by the text below them when the screenshots have positions (decision 189)', () => {
    const blobs = [new Blob(['a']), new Blob(['b']), new Blob(['c'])];
    const photos = [
      { blob: blobs[0]!, anchor: 'Alles parat?' }, // above a line that is no step
      { blob: blobs[1]!, anchor: 'Alles 25 Minuten im Ofen' },
      { blob: blobs[2]! }, // no text below it on the screenshot
    ];
    // one photo less than steps, one more than appended steps: by number nothing would fit
    expect(linkWithScreenshots(link, shots, photos).options.stepImageBlobs).toEqual([{ step: 3, blob: blobs[1] }]);
  });

  it('gives the photo to the whole step when the step has several sentences (decision 214)', () => {
    const blobs = [new Blob(['a']), new Blob(['b'])];
    // screenshot lines with positions: two text blocks, each below a photo, the first with two sentences
    const lines = classifyLines([
      { text: 'Zubereitung', blockStart: true },
      { text: 'Die Zwiebel in Ringe schneiden und', blockStart: true },
      { text: 'in einer Pfanne anbraten. Dann den', blockStart: false },
      { text: 'Knoblauch zugeben. Alles kurz ziehen lassen.', blockStart: false },
      { text: 'Alles 25 Minuten im Ofen backen.', blockStart: true },
    ]).lines;
    const steps = assembleRecipe(lines).steps;
    expect(steps).toEqual([
      'Die Zwiebel in Ringe schneiden und in einer Pfanne anbraten. Dann den Knoblauch zugeben. Alles kurz ziehen lassen.',
      'Alles 25 Minuten im Ofen backen.',
    ]);
    const photos = [
      { blob: blobs[0]!, anchor: 'Die Zwiebel in Ringe schneiden und' },
      { blob: blobs[1]!, anchor: 'Alles 25 Minuten im Ofen backen.' },
    ];
    const plan = linkWithScreenshots(link, steps, photos);
    expect(plan.imported.steps).toEqual([...link.steps, ...steps]);
    expect(plan.options.stepImageBlobs).toEqual([
      { step: 2, blob: blobs[0] },
      { step: 3, blob: blobs[1] },
    ]);
  });
});

describe('saveLinkWithScreenshots', () => {
  it('saves one recipe with all steps, the link photo and the OCR hint instead of "steps incomplete"', async () => {
    const photos = [new Blob(['a']), new Blob(['b']), new Blob(['c'])];
    const rec = await saveLinkWithScreenshots(link, shots, photos);
    expect(rec.inbox).toBe(true);
    expect(rec.steps).toEqual([...link.steps, 'Die Zwiebel in Ringe schneiden.', 'Alles 25 Minuten im Ofen backen.']);
    expect(rec.issues).toContain(OCR_ISSUE);
    expect(rec.issues).not.toContain(PARTIAL_STEPS_ISSUE);
    expect(fromUrl).toEqual(['https://example.org/img/step-2.jpg']);
    expect(resolveStepImages(rec.steps, rec.stepImages).map((s) => !!s)).toEqual([false, true, true, true]);
  });

  it('keeps "steps incomplete" when the screenshots brought nothing new', async () => {
    const rec = await saveLinkWithScreenshots(link, []);
    expect(rec.steps).toEqual(link.steps);
    expect(rec.issues).toContain(PARTIAL_STEPS_ISSUE);
    expect(rec.issues ?? []).not.toContain(OCR_ISSUE);
  });
});
