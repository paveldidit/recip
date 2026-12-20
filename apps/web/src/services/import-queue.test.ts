import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportResponse, ImportedRecipe } from '@recip/shared';
import { initDevice } from '../data/device';
import { db, resetDb } from '../data/db';
import { repos } from '../repositories';

const importFromUrl = vi.fn<(url: string) => Promise<ImportResponse>>();
vi.mock('../adapters/import/worker-client', () => ({
  importFromUrl: (url: string) => importFromUrl(url),
  getWorkerConfig: async () => ({ url: 'https://worker.test', key: 'k' }),
}));

import {
  clearJobs,
  configureQueue,
  enqueueScreenshotGroups,
  enqueueUrls,
  retryFailedJobs,
  startImportQueue,
  summarizeJobs,
  whenQueueIdle,
} from './import-queue';
import { planUrlList, acceptCleanInboxRecipes, importUrl } from './import';
import { setOcrEngine } from './ocr';
import { setAiService, ai as defaultAi } from './ai';
import { setImageService, images } from './images';
import type { AiService } from '@recip/shared';
import { t } from '../i18n';

function recipe(title: string, extra: Partial<ImportedRecipe> = {}): ImportedRecipe {
  return {
    title,
    ingredients: [{ text: '200 g Mehl' }, { text: '1 Zwiebel' }],
    steps: ['Alles verrühren.', 'Backen.'],
    extractor: 'test',
    ...extra,
  };
}
const ok = (title: string): ImportResponse => ({ ok: true, recipe: recipe(title) });

beforeEach(async () => {
  resetDb();
  await initDevice();
  importFromUrl.mockReset();
  configureQueue({ hostGapMs: 0, backoffBaseMs: 1, sleep: async () => undefined });
  setOcrEngine(undefined);
});

describe('import queue', () => {
  it('imports every queued url into the inbox and tracks status', async () => {
    importFromUrl.mockImplementation(async (url) => ok(`Rezept ${url.slice(-1)}`));
    const { queued } = await enqueueUrls(['https://a.test/1', 'https://b.test/2', 'https://c.test/3']);
    expect(queued).toBe(3);
    await whenQueueIdle();
    const jobs = await db.importJobs.toArray();
    expect(jobs.every((j) => j.status === 'imported' || j.status === 'review')).toBe(true);
    const recipes = await repos.recipes.all();
    expect(recipes).toHaveLength(3);
    expect(recipes.every((r) => r.inbox && r.sourceUrl?.startsWith('https://'))).toBe(true);
    expect(summarizeJobs(jobs).finished).toBe(3);
  });

  it('never runs more than two url jobs at once', async () => {
    let active = 0;
    let max = 0;
    importFromUrl.mockImplementation(async (url) => {
      active++;
      max = Math.max(max, active);
      await new Promise((r) => setTimeout(r, 15));
      active--;
      return ok(`Gericht ${url}`);
    });
    await enqueueUrls(Array.from({ length: 6 }, (_, i) => `https://h${i}.test/r${i}`));
    await whenQueueIdle();
    expect(max).toBe(2);
    expect(importFromUrl).toHaveBeenCalledTimes(6);
  });

  it('spaces requests to the same host', async () => {
    const sleeps: number[] = [];
    configureQueue({ hostGapMs: 1000, backoffBaseMs: 1, sleep: async (ms) => void sleeps.push(ms) });
    importFromUrl.mockImplementation(async (url) => ok(`Seite ${url}`));
    await enqueueUrls(['https://same.test/a', 'https://same.test/b', 'https://other.test/c']);
    await whenQueueIdle();
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toBeGreaterThan(0);
  });

  it('retries network errors and rate limits with backoff, then succeeds', async () => {
    let n = 0;
    importFromUrl.mockImplementation(async () => {
      n++;
      if (n === 1) return { ok: false, error: 'fetch-failed', message: 'network' };
      if (n === 2) return { ok: false, error: 'rate-limited' };
      return ok('Endlich');
    });
    await enqueueUrls(['https://r.test/1']);
    await whenQueueIdle();
    const [job] = await db.importJobs.toArray();
    expect(job?.status === 'imported' || job?.status === 'review').toBe(true);
    expect(job?.attempts).toBe(3);
  });

  it('fails after max attempts and offers retry', async () => {
    importFromUrl.mockResolvedValue({ ok: false, error: 'fetch-failed', message: 'network' });
    await enqueueUrls(['https://down.test/1']);
    await whenQueueIdle();
    let [job] = await db.importJobs.toArray();
    expect(job?.status).toBe('failed');
    expect(job?.errorCode).toBe('network');
    expect(job?.attempts).toBe(3);

    importFromUrl.mockResolvedValue(ok('Wieder da'));
    expect(await retryFailedJobs()).toBe(1);
    await whenQueueIdle();
    [job] = await db.importJobs.toArray();
    expect(job?.status).not.toBe('failed');
    expect(job?.recipeId).toBeTruthy();
  });

  it('does not retry permanent errors and flags screenshot redirects', async () => {
    importFromUrl.mockImplementation(async (url) =>
      url.endsWith('/nr') ? { ok: false, error: 'no-recipe-found' } : { ok: false, error: 'unsupported-source', redirect: 'screenshot' },
    );
    await enqueueUrls(['https://x.test/nr', 'https://y.test/app']);
    await whenQueueIdle();
    const jobs = await db.importJobs.toArray();
    expect(importFromUrl).toHaveBeenCalledTimes(2);
    expect(jobs.map((j) => j.errorCode).sort()).toEqual(['no-recipe-found', 'redirect-screenshot']);
    expect(jobs.every((j) => j.status === 'failed')).toBe(true);
  });

  it('marks recipes with unknown ingredients as "review" and others as "imported"', async () => {
    importFromUrl.mockImplementation(async (url) =>
      url.endsWith('/odd')
        ? { ok: true, recipe: recipe('Seltsam', { ingredients: [{ text: '3 Zirkonium-Flocken' }] }) }
        : ok('Normal'),
    );
    await enqueueUrls(['https://s.test/odd', 'https://t.test/fine']);
    await whenQueueIdle();
    const byUrl = Object.fromEntries((await db.importJobs.toArray()).map((j) => [j.url, j.status]));
    expect(byUrl['https://s.test/odd']).toBe('review');
    expect(byUrl['https://t.test/fine']).toBe('imported');
    expect(await acceptCleanInboxRecipes()).toBe(1);
    const left = (await repos.recipes.all()).filter((r) => r.inbox);
    expect(left.map((r) => r.title)).toEqual(['Seltsam']);
  });

  it('detects duplicates: against existing recipes and within the batch', async () => {
    importFromUrl.mockImplementation(async (url) => ok(`Titel ${url}`));
    await enqueueUrls(['https://d.test/first']);
    await whenQueueIdle();
    await acceptCleanInboxRecipes(); // only finished recipes count as duplicates (decision 196)
    const plan = (await enqueueUrls(['https://www.d.test/first?utm_source=x', 'https://d.test/new', 'https://d.test/new/'])).plan;
    await whenQueueIdle();
    expect(plan.fresh).toEqual(['https://d.test/new']);
    expect(plan.duplicates.map((d) => d.reason)).toEqual(['existing', 'batch']);
    expect(await db.importJobs.count()).toBe(2);
  });

  it('queues the link of an unfinished import again and replaces it (decision 196)', async () => {
    importFromUrl.mockResolvedValue(ok('Halb fertig'));
    await enqueueUrls(['https://d.test/draft']);
    await whenQueueIdle();
    const [draft] = await repos.recipes.all();
    const { plan } = await enqueueUrls(['https://d.test/draft']);
    expect(plan.fresh).toEqual(['https://d.test/draft']);
    await whenQueueIdle();
    const recipes = await repos.recipes.all();
    expect(recipes.map((r) => r.id)).toEqual([draft!.id]);
  });

  it('marks a job as duplicate when the extracted title already exists', async () => {
    importFromUrl.mockResolvedValue(ok('Gleicher Titel'));
    await enqueueUrls(['https://e.test/1']);
    await whenQueueIdle();
    await acceptCleanInboxRecipes();
    await enqueueUrls(['https://f.test/2']);
    await whenQueueIdle();
    const jobs = await db.importJobs.toArray();
    expect(jobs.filter((j) => j.status === 'duplicate')).toHaveLength(1);
    expect(jobs.filter((j) => j.recipeId)).toHaveLength(1);
    expect(await repos.recipes.count()).toBe(1);
  });

  it('resumes interrupted jobs after a restart', async () => {
    importFromUrl.mockImplementation(async (url) => ok(url.endsWith('1') ? 'Kürbissuppe' : 'Lasagne'));
    const now = new Date().toISOString();
    await db.importJobs.bulkAdd([
      { id: 'j1', batchId: 'b', kind: 'url', url: 'https://g.test/1', status: 'running', createdAt: now, updatedAt: now, attempts: 1 },
      { id: 'j2', batchId: 'b', kind: 'url', url: 'https://g.test/2', status: 'queued', createdAt: now, updatedAt: now, attempts: 0 },
    ]);
    await startImportQueue();
    await whenQueueIdle();
    const jobs = await db.importJobs.toArray();
    expect(jobs.every((j) => j.status === 'imported' || j.status === 'review')).toBe(true);
    expect(await repos.recipes.count()).toBe(2);
  });

  it('processes screenshot jobs through OCR and drops the blobs afterwards', async () => {
    setOcrEngine(async () => [
      ['Pilzpfanne', 'Zutaten für 2 Portionen', '250 g Champignons', '1 Zwiebel'],
      ['1 Zwiebel', 'Zubereitung', '1. Pilze braten.'],
    ]);
    const { queued } = await enqueueScreenshotGroups([{ blobs: [new Blob(['a']), new Blob(['b'])] }]);
    expect(queued).toBe(1);
    await whenQueueIdle();
    const [job] = await db.importJobs.toArray();
    expect(job?.status).toBe('review');
    expect(job?.images).toBeUndefined();
    const [rec] = await repos.recipes.all();
    expect(rec?.title).toBe('Pilzpfanne');
    expect(rec?.servings).toBe(2);
    expect(rec?.ingredients).toHaveLength(2);
    expect(rec?.steps).toEqual(['Pilze braten.']);
    expect(rec?.inbox).toBe(true);
    expect(rec?.issues).toContain('ocr-unchecked');
  });

  it('runs screenshot jobs one at a time and keeps blobs when OCR fails', async () => {
    let active = 0;
    let max = 0;
    setOcrEngine(async () => {
      active++;
      max = Math.max(max, active);
      await new Promise((r) => setTimeout(r, 10));
      active--;
      throw new Error('ocr broke');
    });
    await enqueueScreenshotGroups([{ blobs: [new Blob(['1'])] }, { blobs: [new Blob(['2'])] }]);
    await whenQueueIdle();
    const jobs = await db.importJobs.toArray();
    expect(max).toBe(1);
    expect(jobs.every((j) => j.status === 'failed' && j.images?.length === 1)).toBe(true);
  });

  it('uses the AI when asked, keeps the cut-out photo and drops the blobs', async () => {
    const original = defaultAi;
    const prevImages = images();
    const saved: Blob[] = [];
    setImageService({
      ...prevImages,
      saveRecipeImage: async (_id, blob) => {
        saved.push(blob);
        return { image: 'img.webp', imageThumb: 'img-thumb.webp', imagePlaceholder: '' };
      },
    });
    const recipeFromImages = vi.fn(async () => recipe('KI-Pfanne', { extractor: 'ai-images' }));
    setAiService({ ...original, recipeFromImages } as AiService);
    setOcrEngine(async () => {
      throw new Error('OCR must not run');
    });
    const photo = new Blob(['photo']);
    try {
      await enqueueScreenshotGroups([{ blobs: [new Blob(['a'])], photo, useAi: true }]);
      await whenQueueIdle();
    } finally {
      setAiService(original);
      setImageService(prevImages);
    }
    const [job] = await db.importJobs.toArray();
    expect(job?.status).toBe('review');
    expect(job?.images).toBeUndefined();
    expect(job?.photo).toBeUndefined();
    const [rec] = await repos.recipes.all();
    expect(rec?.title).toBe('KI-Pfanne');
    expect(rec?.image).toBe('img.webp');
    expect(rec?.issues).toContain('ai-unchecked');
    expect(saved).toHaveLength(1); // the stored photo (jsdom's IndexedDB clones Blobs as plain objects)
  });

  it('falls back to on-device OCR when the AI fails', async () => {
    const original = defaultAi;
    setAiService({
      ...original,
      recipeFromImages: async () => {
        throw new Error('offline');
      },
    } as AiService);
    setOcrEngine(async () => [['Pilzpfanne', '250 g Champignons', 'Zubereitung', '1. Braten.']]);
    try {
      await enqueueScreenshotGroups([{ blobs: [new Blob(['a'])], useAi: true }]);
      await whenQueueIdle();
    } finally {
      setAiService(original);
    }
    const [rec] = await repos.recipes.all();
    expect(rec?.title).toBe('Pilzpfanne');
    expect(rec?.issues).toContain('ocr-unchecked');
  });

  describe('duplicates of screenshot jobs (decision 239)', () => {
    const pilzOcr = async () => [['Pilzpfanne', '250 g Champignons', 'Zubereitung', '1. Braten.']];

    it('marks a screenshot job as duplicate when a finished recipe has the title, and drops its images', async () => {
      importFromUrl.mockResolvedValue(ok('Pilzpfanne'));
      await enqueueUrls(['https://p.test/pilz']);
      await whenQueueIdle();
      expect(await acceptCleanInboxRecipes()).toBe(1);
      const [finished] = await repos.recipes.all();
      setOcrEngine(pilzOcr);
      await enqueueScreenshotGroups([{ blobs: [new Blob(['a'])], photo: new Blob(['p']) }]);
      await whenQueueIdle();
      const job = (await db.importJobs.toArray()).find((j) => j.kind === 'screenshots');
      expect(job?.status).toBe('duplicate');
      expect(job?.duplicateOf).toBe(finished!.id);
      expect(job?.title).toBe('Pilzpfanne');
      expect(job?.images).toBeUndefined();
      expect(job?.photo).toBeUndefined();
      expect(job?.recipeId).toBeUndefined();
      expect(await repos.recipes.count()).toBe(1);
    });

    it('replaces an unfinished import; a second group with the same title in one batch replaces the first', async () => {
      setOcrEngine(pilzOcr);
      await enqueueScreenshotGroups([{ blobs: [new Blob(['a'])] }, { blobs: [new Blob(['b'])] }]);
      await whenQueueIdle();
      const jobs = await db.importJobs.toArray();
      expect(jobs.map((j) => j.status)).toEqual(['review', 'review']);
      const recipes = await repos.recipes.all();
      expect(recipes).toHaveLength(1);
      expect(jobs.every((j) => j.recipeId === recipes[0]!.id)).toBe(true);
    });

    it('does not compare the placeholder title or an empty title', async () => {
      const original = defaultAi;
      const titles = [t.import.untitledOcr, t.import.untitledOcr, '', ''];
      setAiService({ ...original, recipeFromImages: async () => recipe(titles.shift() ?? '', { extractor: 'ai-images' }) } as AiService);
      try {
        await enqueueScreenshotGroups([1, 2, 3, 4].map((n) => ({ blobs: [new Blob([String(n)])], useAi: true })));
        await whenQueueIdle();
      } finally {
        setAiService(original);
      }
      const jobs = await db.importJobs.toArray();
      expect(jobs.every((j) => j.status === 'review')).toBe(true);
      expect(await repos.recipes.count()).toBe(4);
    });
  });

  it('clears the list', async () => {
    importFromUrl.mockImplementation(async (url) => ok(`Clear ${url}`));
    await enqueueUrls(['https://c.test/1', 'https://c.test/2']);
    await whenQueueIdle();
    await clearJobs();
    expect(await db.importJobs.count()).toBe(0);
  });
});

describe('planUrlList', () => {
  it('sorts links into fresh, duplicate, kptncook and invalid', () => {
    const plan = planUrlList(
      ['https://a.test/x', 'https://a.test/x#frag', 'https://share.kptncook.com/invented-1', 'ftp://nope', 'https://known.test/r', 'https://q.test/1'],
      { recipes: [{ id: '1', title: 'Bekannt', sourceUrl: 'https://www.known.test/r/' }], queuedUrls: ['https://q.test/1'] },
    );
    expect(plan.fresh).toEqual(['https://a.test/x']);
    expect(plan.duplicates.map((d) => d.reason)).toEqual(['batch', 'existing', 'queued']);
    expect(plan.kptncook).toEqual(['https://share.kptncook.com/invented-1']);
    expect(plan.invalid).toEqual(['ftp://nope']);
  });
});

describe('importUrl with a KptnCook link (single import only)', () => {
  it('asks the worker and saves what the shared page contains', async () => {
    importFromUrl.mockResolvedValueOnce(ok('Linsenbowl'));
    const r = await importUrl('https://mobile.kptncook.com/r/invented-1');
    expect(importFromUrl).toHaveBeenCalledWith('https://mobile.kptncook.com/r/invented-1');
    expect(r.kind).toBe('saved');
  });

  it('marks the recipe when the page shows only the first steps', async () => {
    importFromUrl.mockResolvedValueOnce({ ok: true, recipe: recipe('Ofenbowl', { warnings: ['partial-steps'] }) });
    const r = await importUrl('https://mobile.kptncook.com/r/invented-3');
    expect(r.kind === 'saved' && r.recipe.issues).toContain('steps-incomplete');
    expect(r.kind === 'saved' && r.recipe.inbox).toBe(true);
  });

  it('offers the screenshot import when the page is only a teaser', async () => {
    importFromUrl.mockResolvedValueOnce({ ok: false, error: 'unsupported-source', redirect: 'screenshot' });
    expect(await importUrl('https://mobile.kptncook.com/r/invented-2')).toEqual({ kind: 'redirect-screenshot' });
  });
});
