import { beforeEach, describe, expect, it } from 'vitest';
import { stepKey, type ImportedRecipe } from '@recip/shared';
import { initDevice } from '../data/device';
import { resetDb } from '../data/db';
import { saveImportedRecipe, saveScreenshotRecipe } from './import';
import { setImageService, type ImageService } from './images';

let n = 0;
let fromUrl: string[] = [];
let fromBlob = 0;
const fake: ImageService = {
  async saveRecipeImage(id) {
    fromBlob++;
    const h = `b${++n}`;
    return { image: `${id}-${h}.webp`, imageThumb: `${id}-${h}-thumb.webp`, imagePlaceholder: '' };
  },
  async saveRecipeImageFromUrl(id, url) {
    fromUrl.push(url);
    if (url.includes('broken')) return undefined;
    const h = `u${++n}`;
    return { image: `${id}-${h}.webp`, imageThumb: `${id}-${h}-thumb.webp`, imagePlaceholder: '' };
  },
  async discardImages() {},
};

const base: ImportedRecipe = {
  title: 'Ofengemüse',
  extractor: 'json-ld',
  ingredients: [{ text: '2 Paprika' }],
  steps: ['Ofen vorheizen.', '', 'Gemüse schneiden.', 'Backen.'],
};

beforeEach(async () => {
  resetDb();
  await initDevice();
  n = 0;
  fromUrl = [];
  fromBlob = 0;
  setImageService(fake);
});

describe('step photos on import', () => {
  it('loads the photos of a link import and stores them per step', async () => {
    const rec = await saveImportedRecipe({
      ...base,
      imageUrl: 'https://img.example.org/cover.jpg',
      stepImages: [
        { step: 0, url: 'https://img.example.org/1.jpg' },
        { step: 2, url: 'https://img.example.org/broken.jpg' },
        { step: 3, url: 'https://img.example.org/3.jpg' },
      ],
    });
    expect(rec.steps).toEqual(['Ofen vorheizen.', 'Gemüse schneiden.', 'Backen.']);
    expect(fromUrl).toContain('https://img.example.org/cover.jpg');
    expect(rec.image).toMatch(/-u\d+\.webp$/);
    // the empty step is dropped, so the photo of "Backen." moves from index 3 to 2
    expect(rec.stepImages?.map((s) => [s.step, s.key])).toEqual([
      [0, stepKey('Ofen vorheizen.')],
      [2, stepKey('Backen.')],
    ]);
    expect(
      rec.stepImages?.every(
        (s) => s.image.startsWith(rec.id) && s.imageThumb.endsWith('-thumb.webp'),
      ),
    ).toBe(true);
  });

  it('keeps old recipes without step photos unchanged', async () => {
    const rec = await saveImportedRecipe(base);
    expect(rec.stepImages).toBeUndefined();
  });

  it('stores photos cut out of screenshots and ignores stale photos of an AI base', async () => {
    const r = await saveScreenshotRecipe({
      title: 'Pfanne',
      ingredients: ['1 Zwiebel'],
      steps: ['Zwiebel schneiden.', 'Braten.'],
      base: { ...base, stepImages: [{ step: 0, url: 'https://img.example.org/ai.jpg' }] },
      stepImages: [{ step: 1, blob: new Blob(['x']) }],
    });
    if (r.kind !== 'saved') throw new Error(r.kind);
    const rec = r.recipe;
    expect(fromUrl).toEqual([]);
    expect(fromBlob).toBe(1);
    expect(rec.stepImages?.map((s) => s.step)).toEqual([1]);
  });
});
