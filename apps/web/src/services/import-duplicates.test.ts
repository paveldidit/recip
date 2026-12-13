import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportedRecipe, ImportResponse, Recipe } from '@recip/shared';
import { initDevice } from '../data/device';
import { resetDb } from '../data/db';
import { repos } from '../repositories';

const importFromUrl = vi.fn<(url: string) => Promise<ImportResponse>>();
vi.mock('../adapters/import/worker-client', () => ({
  importFromUrl: (url: string) => importFromUrl(url),
  getWorkerConfig: async () => ({ url: 'https://worker.test', key: 'k' }),
}));

import { acceptInboxRecipe, fetchUrlRecipe, importUrl, replaceRecipeFromImport, saveImportedRecipe, saveLinkWithScreenshots, saveScreenshotRecipe } from './import';
import { setImageService, type ImageService } from './images';

// Invented recipe and placeholder addresses only (CLAUDE.md, apps/worker/KPTNCOOK.md).
const SHORT_1 = 'https://mobile.kptncook.com/r/invented-1';
const SHORT_2 = 'https://mobile.kptncook.com/r/invented-2';
const PAGE = 'https://app.kptncook.com/de/recipes/invented-bowl/invented-uid';

let n = 0;
let discarded: string[] = [];
const fake: ImageService = {
  async saveRecipeImage(id) {
    const h = `b${++n}`;
    return { image: `${id}-${h}.webp`, imageThumb: `${id}-${h}-thumb.webp`, imagePlaceholder: '' };
  },
  async saveRecipeImageFromUrl(id) {
    const h = `u${++n}`;
    return { image: `${id}-${h}.webp`, imageThumb: `${id}-${h}-thumb.webp`, imagePlaceholder: '' };
  },
  async discardImages(names) {
    discarded.push(...names.filter((x): x is string => !!x));
  },
};

function page(extra: Partial<ImportedRecipe> = {}): ImportedRecipe {
  return {
    title: 'Erfundene Ofenbowl',
    extractor: 'kptncook',
    sourceUrl: PAGE,
    imageUrl: 'https://example.org/cover.jpg',
    ingredients: [{ text: '250 g Süßkartoffel' }, { text: '1 Zwiebel' }],
    steps: ['Den Ofen vorheizen.', 'Die Süßkartoffel würfeln.'],
    stepImages: [{ step: 0, url: 'https://example.org/step-1.jpg' }],
    warnings: ['partial-steps'],
    ...extra,
  };
}

/** A recipe that went through the review: out of the inbox, without "Schritte unvollständig". */
async function finishedRecipe(extra: Partial<ImportedRecipe> = {}): Promise<Recipe> {
  const rec = await saveImportedRecipe(page({ warnings: [], ...extra }));
  await acceptInboxRecipe(rec.id);
  return (await repos.recipes.get(rec.id))!;
}

beforeEach(async () => {
  resetDb();
  await initDevice();
  n = 0;
  discarded = [];
  importFromUrl.mockReset();
  setImageService(fake);
});

describe('fetchUrlRecipe: finished recipe or unfinished import (decision 196)', () => {
  it('a finished recipe shared again through another short link is a duplicate (worker gives the page address)', async () => {
    const done = await finishedRecipe({ sourceUrl: `${PAGE}` });
    importFromUrl.mockResolvedValueOnce({ ok: true, recipe: page({ title: 'Anders benannt', sourceUrl: PAGE }) });
    const r = await fetchUrlRecipe(SHORT_2);
    expect(r).toMatchObject({ kind: 'duplicate', existing: { id: done.id, draft: false, reason: 'url' } });
  });

  it('a finished recipe with a soft hyphen in the title of the new page is a duplicate', async () => {
    const done = await finishedRecipe({ title: 'Linsencurry', sourceUrl: 'https://example.org/a' });
    importFromUrl.mockResolvedValueOnce({ ok: true, recipe: page({ title: 'Linsen­curry', sourceUrl: 'https://example.org/b' }) });
    expect(await fetchUrlRecipe('https://example.org/b')).toMatchObject({ kind: 'duplicate', existing: { id: done.id } });
  });

  it('an unfinished import (inbox) gives no warning and is replaced: still one recipe, same id', async () => {
    importFromUrl.mockResolvedValue({ ok: true, recipe: page() });
    const first = await importUrl(SHORT_1);
    expect(first.kind).toBe('saved');
    const firstId = first.kind === 'saved' ? first.recipe.id : '';
    const fetched = await fetchUrlRecipe(SHORT_2);
    expect(fetched).toMatchObject({ kind: 'fetched', replaceId: firstId });
    const second = await importUrl(SHORT_2);
    expect(second.kind === 'saved' && second.recipe.id).toBe(firstId);
    expect(await repos.recipes.count()).toBe(1);
  });

  it('"Schritte unvollständig" outside the inbox also counts as unfinished', async () => {
    const rec = await saveImportedRecipe(page());
    await repos.recipes.patch(rec.id, { inbox: false });
    importFromUrl.mockResolvedValueOnce({ ok: true, recipe: page() });
    expect(await fetchUrlRecipe(SHORT_2)).toMatchObject({ kind: 'fetched', replaceId: rec.id });
  });

  it('is compared with screenshots too: link + screenshots replaces the draft', async () => {
    const draft = await saveImportedRecipe(page());
    importFromUrl.mockResolvedValueOnce({ ok: true, recipe: page() });
    const fetched = await fetchUrlRecipe(SHORT_2);
    if (fetched.kind !== 'fetched') throw new Error(fetched.kind);
    const rec = await saveLinkWithScreenshots(fetched.recipe, ['3. Alles 20 Minuten backen.'], [], fetched.replaceId);
    expect(rec.id).toBe(draft.id);
    expect(rec.steps).toHaveLength(3);
    expect(rec.issues).not.toContain('steps-incomplete');
    expect(await repos.recipes.count()).toBe(1);
  });

  it('"Überschreiben" (replaceId) skips the check', async () => {
    const done = await finishedRecipe();
    importFromUrl.mockResolvedValueOnce({ ok: true, recipe: page() });
    expect(await fetchUrlRecipe(SHORT_2, { replaceId: done.id })).toMatchObject({ kind: 'fetched', replaceId: done.id });
  });
});

describe('replaceRecipeFromImport (decision 197)', () => {
  it('keeps the id, ratings, favourite, collection entries, cook log and unknown fields', async () => {
    const done = await finishedRecipe();
    await repos.recipes.put({ ...done, futureField: 'bleibt', title: 'Meine Ofenbowl' } as Recipe);
    await repos.ratings.put({ id: `${done.id}:p1`, recipeId: done.id, profileId: 'p1', stars: 5 });
    await repos.favorites.put({ id: done.id, recipeId: done.id });
    await repos.collectionEntries.put({ id: `c1:${done.id}`, collectionId: 'c1', recipeId: done.id });
    await repos.cookLog.put({ id: 'log1', recipeId: done.id, cookedAt: '2026-12-01T18:00:00.000Z' });
    const oldImages = [done.image, done.imageThumb, ...(done.stepImages ?? []).flatMap((s) => [s.image, s.imageThumb])];

    const rec = await replaceRecipeFromImport(done.id, page({ title: 'Erfundene Ofenbowl', steps: ['Neu 1.', 'Neu 2.', 'Neu 3.'], stepImages: [] }));

    expect(rec.id).toBe(done.id);
    expect(rec.createdAt).toBe(done.createdAt);
    expect((rec as Recipe & { futureField?: string }).futureField).toBe('bleibt');
    expect(rec.title).toBe('Erfundene Ofenbowl');
    expect(rec.steps).toEqual(['Neu 1.', 'Neu 2.', 'Neu 3.']);
    // back to "Neu importiert" with fresh review hints
    expect(rec.inbox).toBe(true);
    expect(rec.issues).toContain('steps-incomplete');
    // new cover, no step photos; the old files are discarded after the save
    expect(rec.image).toBeTruthy();
    expect(oldImages).not.toContain(rec.image);
    expect(rec.stepImages).toBeUndefined();
    expect(discarded.sort()).toEqual(oldImages.filter(Boolean).sort());

    expect(await repos.recipes.count()).toBe(1);
    expect(await repos.ratings.get(`${done.id}:p1`)).toMatchObject({ stars: 5 });
    expect(await repos.favorites.get(done.id)).toBeTruthy();
    expect(await repos.collectionEntries.get(`c1:${done.id}`)).toBeTruthy();
    expect(await repos.cookLog.get('log1')).toBeTruthy();
  });

  it('a screenshot import can overwrite too', async () => {
    const done = await finishedRecipe();
    const r = await saveScreenshotRecipe({ title: 'Erfundene Ofenbowl', ingredients: ['1 Zwiebel'], steps: ['Kochen.'], replaceId: done.id });
    if (r.kind !== 'saved') throw new Error(r.kind);
    const rec = r.recipe;
    expect(rec.id).toBe(done.id);
    expect(rec.ingredients).toHaveLength(1);
    expect(rec.image).toBeUndefined();
    expect(await repos.recipes.count()).toBe(1);
  });
});

describe('saveScreenshotRecipe: the same rule as the link import (decision 196)', () => {
  it('stops at a finished recipe with this title, before the cover photo is taken', async () => {
    const done = await finishedRecipe();
    let asked = false;
    const r = await saveScreenshotRecipe({
      title: '  Erfundene Ofenbowl ',
      ingredients: ['1 Zwiebel'],
      steps: ['Kochen.'],
      image: async () => {
        asked = true;
        return new Blob(['cover']);
      },
    });
    expect(r).toMatchObject({ kind: 'duplicate', existing: { id: done.id, title: 'Erfundene Ofenbowl', draft: false, reason: 'title' } });
    expect(asked).toBe(false);
    expect(await repos.recipes.count()).toBe(1);
  });

  it('replaces an unfinished import with this title without asking: same id', async () => {
    const draft = await saveImportedRecipe(page());
    const r = await saveScreenshotRecipe({ title: 'Erfundene Ofenbowl', ingredients: ['1 Zwiebel'], steps: ['Kochen.'], image: async () => new Blob(['cover']) });
    expect(r.kind === 'saved' && r.recipe.id).toBe(draft.id);
    expect(r.kind === 'saved' && r.recipe.image).toBeTruthy();
    expect(await repos.recipes.count()).toBe(1);
  });

  it('saves a new recipe when the title is new', async () => {
    await finishedRecipe();
    const r = await saveScreenshotRecipe({ title: 'Ganz anderes Gericht', ingredients: ['1 Zwiebel'], steps: ['Kochen.'] });
    expect(r.kind).toBe('saved');
    expect(await repos.recipes.count()).toBe(2);
  });
});
