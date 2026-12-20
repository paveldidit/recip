import { uuid, type ImportedRecipe } from '@recip/shared';
import { db, type ImportJob, type ImportJobStatus } from '../data/db';
import { nowStamp } from '../data/device';
import { importFromUrl } from '../adapters/import/worker-client';
import { t } from '../i18n';
import { findExistingRecipe, planUrls, recognizeScreenshots, saveImportedRecipe, OCR_ISSUE, type UrlPlan } from './import';
import { assembleRecipe, ingredientLines } from './import-lib/classify-lines';
import { stepPhotosFromScreenshots } from './screenshot-photos';
import type { TextBox } from './import-lib/photo-regions';
import { isKptnCookUrl } from './import-lib/links';
import { useLive } from './live';
import { AI_ISSUE, ai } from './ai';

export type { ImportJob, ImportJobStatus } from '../data/db';

/**
 * Persistent import queue (table `importJobs`, local only). Jobs survive closing the app:
 * `startImportQueue()` re-queues interrupted jobs and keeps working through the list.
 */

export interface QueueConfig {
  urlConcurrency: number;
  screenshotConcurrency: number;
  /** Minimum pause between two requests to the same host. */
  hostGapMs: number;
  /** Total number of tries per job for network errors / rate limits. */
  maxAttempts: number;
  backoffBaseMs: number;
  sleep: (ms: number) => Promise<void>;
}

const defaults: QueueConfig = {
  urlConcurrency: 2,
  screenshotConcurrency: 1,
  hostGapMs: 1500,
  maxAttempts: 3,
  backoffBaseMs: 4000,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};
let cfg: QueueConfig = { ...defaults };

/** Adjusts the queue (tests). Call without argument to restore the defaults. */
export function configureQueue(partial?: Partial<QueueConfig>): void {
  cfg = { ...defaults, ...partial };
}

const inflight = new Map<string, ImportJob['kind']>();
const retryAt = new Map<string, number>();
const hostNext = new Map<string, number>();
const idleWaiters: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let scheduling = false;
let again = false;
let started = false;

async function patch(id: string, changes: Partial<ImportJob>, remove: (keyof ImportJob)[] = []): Promise<void> {
  const updatedAt = nowStamp(); // outside of the Dexie transaction (nowStamp writes the clock to `kv`)
  await db.importJobs.where('id').equals(id).modify((j) => {
    Object.assign(j, changes, { updatedAt });
    for (const k of remove) delete (j as Partial<ImportJob>)[k];
  });
}

function slotsFree(kind: ImportJob['kind']): boolean {
  const used = [...inflight.values()].filter((k) => k === kind).length;
  return used < (kind === 'url' ? cfg.urlConcurrency : cfg.screenshotConcurrency);
}

async function schedule(): Promise<void> {
  if (scheduling) {
    again = true;
    return;
  }
  scheduling = true;
  try {
    do {
      again = false;
      const queued = (await db.importJobs.where('status').equals('queued').sortBy('createdAt')).filter((j) => !inflight.has(j.id));
      const now = Date.now();
      let nextWake: number | undefined;
      for (const job of queued) {
        const wait = (retryAt.get(job.id) ?? 0) - now;
        if (wait > 0) {
          nextWake = Math.min(nextWake ?? Infinity, now + wait);
          continue;
        }
        if (!slotsFree(job.kind)) continue;
        inflight.set(job.id, job.kind);
        retryAt.delete(job.id);
        await patch(job.id, { status: 'running' });
        void run(job).finally(() => {
          inflight.delete(job.id);
          void schedule();
        });
      }
      if (timer) clearTimeout(timer);
      timer = undefined;
      if (nextWake !== undefined) timer = setTimeout(() => void schedule(), Math.max(0, nextWake - Date.now()));
    } while (again);
    if (inflight.size === 0 && !timer) {
      for (const w of idleWaiters.splice(0)) w();
    }
  } finally {
    scheduling = false;
  }
}

/** Resolves as soon as no job is running and none is waiting for a retry. */
export function whenQueueIdle(): Promise<void> {
  return new Promise((resolve) => {
    idleWaiters.push(resolve);
    void schedule();
  });
}

async function finish(id: string, status: ImportJobStatus, changes: Partial<ImportJob> = {}, remove: (keyof ImportJob)[] = []): Promise<void> {
  await patch(id, { status, ...changes }, remove);
}

const RETRYABLE = new Set(['fetch-failed', 'rate-limited']);

async function runUrl(job: ImportJob): Promise<void> {
  const url = job.url!;
  const attempts = job.attempts + 1;
  if (isKptnCookUrl(url)) {
    await finish(job.id, 'failed', { attempts, errorCode: 'redirect-screenshot', error: 'screenshot' });
    return;
  }
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    await finish(job.id, 'failed', { attempts, errorCode: 'invalid-url' });
    return;
  }
  // polite pacing per host: reserve the next free slot synchronously
  const slot = Math.max(Date.now(), hostNext.get(host) ?? 0);
  hostNext.set(host, slot + cfg.hostGapMs);
  if (slot > Date.now()) await cfg.sleep(slot - Date.now());

  const res = await importFromUrl(url);
  if (!res.ok) {
    if (res.redirect === 'screenshot') {
      await finish(job.id, 'failed', { attempts, errorCode: 'redirect-screenshot', error: 'screenshot' });
      return;
    }
    if (RETRYABLE.has(res.error) && attempts < cfg.maxAttempts) {
      const factor = res.error === 'rate-limited' ? 2 : 1;
      retryAt.set(job.id, Date.now() + cfg.backoffBaseMs * factor * 2 ** (attempts - 1));
      await finish(job.id, 'queued', { attempts, errorCode: res.error, ...(res.message ? { error: res.message } : {}) });
      return;
    }
    const code = res.error === 'fetch-failed' && res.message === 'network' ? 'network' : res.error;
    await finish(job.id, 'failed', { attempts, errorCode: code, ...(res.message ? { error: res.message } : {}) });
    return;
  }
  const imported: ImportedRecipe = { ...res.recipe, sourceUrl: res.recipe.sourceUrl ?? url };
  const existing = await findExistingRecipe({ title: imported.title, sourceUrl: imported.sourceUrl });
  // only a finished recipe is skipped; an unfinished import of it is replaced (decision 196)
  if (existing && !existing.draft) {
    await finish(job.id, 'duplicate', { attempts, duplicateOf: existing.id, title: imported.title }, ['error', 'errorCode']);
    return;
  }
  const rec = await saveImportedRecipe(imported, existing ? { replaceId: existing.id } : {});
  await finish(job.id, rec.issues?.length ? 'review' : 'imported', { attempts, recipeId: rec.id, title: rec.title }, ['error', 'errorCode']);
}

async function recognizeOnDevice(job: ImportJob, blobs: Blob[]): Promise<{ imported: ImportedRecipe; layout?: TextBox[][] }> {
  const result = await recognizeScreenshots(blobs);
  const asm = assembleRecipe(result.lines);
  const imported: ImportedRecipe = {
    title: job.title?.trim() || asm.title || result.firstLine || t.import.untitledOcr,
    ingredients: ingredientLines(asm.ingredients, asm.uncertainIngredients),
    steps: asm.steps,
    extractor: 'ocr',
    ...(result.servings ? { servings: result.servings } : {}),
  };
  return { imported, ...(result.layout ? { layout: result.layout } : {}) };
}

async function runScreenshots(job: ImportJob): Promise<void> {
  const attempts = job.attempts + 1;
  const blobs = job.images ?? [];
  if (!blobs.length) {
    await finish(job.id, 'failed', { attempts, errorCode: 'no-images' });
    return;
  }
  let imported: ImportedRecipe | undefined;
  let issue = OCR_ISSUE;
  if (job.useAi) {
    try {
      imported = await ai.recipeFromImages(blobs);
      if (job.title?.trim()) imported = { ...imported, title: job.title.trim() };
      issue = AI_ISSUE;
    } catch {
      // AI unavailable, offline or no recipe found → on-device OCR as fallback
    }
  }
  let layout: TextBox[][] | undefined;
  if (!imported) ({ imported, layout } = await recognizeOnDevice(job, blobs));
  // same rule as the link import, by title only (decisions 196, 239); the placeholder title matches nothing
  const title = imported.title.trim();
  const existing = title && title !== t.import.untitledOcr ? await findExistingRecipe({ title }) : undefined;
  if (existing && !existing.draft) {
    await finish(job.id, 'duplicate', { attempts, duplicateOf: existing.id, title: imported.title }, ['images', 'photo', 'error', 'errorCode']);
    return;
  }
  // photos inside the screenshots go to the step below them, or by number when that fits (decisions 142, 189)
  const stepImageBlobs = await stepPhotosFromScreenshots(blobs, imported.steps, layout);
  const rec = await saveImportedRecipe(imported, {
    ...(existing ? { replaceId: existing.id } : {}),
    extraIssues: [issue],
    ...(job.photo ? { imageBlob: job.photo } : {}),
    ...(stepImageBlobs.length ? { stepImageBlobs } : {}),
  });
  // blobs are only needed until the recipe exists
  await finish(job.id, 'review', { attempts, recipeId: rec.id, title: rec.title }, ['images', 'photo', 'error', 'errorCode']);
}

async function run(job: ImportJob): Promise<void> {
  try {
    if (job.kind === 'url') await runUrl(job);
    else await runScreenshots(job);
  } catch (e) {
    const attempts = job.attempts + 1;
    const message = e instanceof Error ? e.message : String(e);
    if (attempts < cfg.maxAttempts && job.kind === 'url') {
      retryAt.set(job.id, Date.now() + cfg.backoffBaseMs * 2 ** (attempts - 1));
      await finish(job.id, 'queued', { attempts, error: message, errorCode: 'unknown' });
    } else {
      await finish(job.id, 'failed', { attempts, error: message, errorCode: 'unknown' });
    }
  }
}

/** Resumes interrupted work (call once at app start). Idempotent. */
export function startImportQueue(): Promise<void> {
  if (!started) {
    started = true;
    if (typeof window !== 'undefined') window.addEventListener('online', () => void schedule());
  }
  return (async () => {
    // jobs that were running when the app was closed are simply queued again
    await db.importJobs.where('status').equals('running').filter((j) => !inflight.has(j.id)).modify({ status: 'queued' });
    await schedule();
  })();
}

// ------------------------------------------------------------------ enqueue

export async function enqueueUrls(urls: string[]): Promise<{ batchId: string; queued: number; plan: UrlPlan }> {
  const plan = await planUrls(urls);
  const batchId = uuid();
  const base = Date.now();
  const stamp = nowStamp();
  const jobs: ImportJob[] = plan.fresh.map((url, i) => ({
    id: uuid(),
    batchId,
    kind: 'url',
    url,
    status: 'queued',
    // keeps the order of the list
    createdAt: new Date(base + i).toISOString(),
    updatedAt: stamp,
    attempts: 0,
  }));
  if (jobs.length) await db.importJobs.bulkAdd(jobs);
  void schedule();
  return { batchId, queued: jobs.length, plan };
}

export interface ScreenshotGroup {
  blobs: Blob[];
  title?: string;
  photo?: Blob;
  useAi?: boolean;
}

/** One job per recipe; the screenshots stay in the job until it is done. */
export async function enqueueScreenshotGroups(groups: ScreenshotGroup[]): Promise<{ batchId: string; queued: number }> {
  const batchId = uuid();
  const base = Date.now();
  const stamp = nowStamp();
  const jobs: ImportJob[] = groups
    .filter((g) => g.blobs.length)
    .map((g, i) => ({
      id: uuid(),
      batchId,
      kind: 'screenshots',
      images: g.blobs,
      ...(g.title ? { title: g.title } : {}),
      ...(g.photo ? { photo: g.photo } : {}),
      ...(g.useAi ? { useAi: true } : {}),
      status: 'queued',
      createdAt: new Date(base + i).toISOString(),
      updatedAt: stamp,
      attempts: 0,
    }));
  if (jobs.length) await db.importJobs.bulkAdd(jobs);
  void schedule();
  return { batchId, queued: jobs.length };
}

// ------------------------------------------------------------------ management

export async function retryJob(id: string): Promise<void> {
  retryAt.delete(id);
  await patch(id, { status: 'queued', attempts: 0 }, ['error', 'errorCode']);
  void schedule();
}

export async function retryFailedJobs(): Promise<number> {
  const failed = await db.importJobs.where('status').equals('failed').toArray();
  // screenshot jobs without images cannot be retried
  const retryable = failed.filter((j) => j.kind === 'url' || (j.images && j.images.length));
  for (const j of retryable) await patch(j.id, { status: 'queued', attempts: 0 }, ['error', 'errorCode']);
  void schedule();
  return retryable.length;
}

export async function removeJob(id: string): Promise<void> {
  if (!inflight.has(id)) await db.importJobs.delete(id);
}

/** "Liste leeren": removes every job that is not running right now (waiting jobs are cancelled). */
export async function clearJobs(): Promise<void> {
  const ids = (await db.importJobs.toArray()).filter((j) => !inflight.has(j.id)).map((j) => j.id);
  await db.importJobs.bulkDelete(ids);
}

// ------------------------------------------------------------------ hooks

export function useImportJobs(): ImportJob[] | undefined {
  return useLive(async () => (await db.importJobs.toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), []);
}

export interface JobSummary {
  total: number;
  waiting: number;
  running: number;
  done: number;
  review: number;
  duplicate: number;
  failed: number;
  /** Finished = everything except waiting/running. */
  finished: number;
}

export function summarizeJobs(jobs: Pick<ImportJob, 'status'>[]): JobSummary {
  const count = (s: ImportJobStatus) => jobs.filter((j) => j.status === s).length;
  const s = {
    total: jobs.length,
    waiting: count('queued'),
    running: count('running'),
    done: count('imported'),
    review: count('review'),
    duplicate: count('duplicate'),
    failed: count('failed'),
  };
  return { ...s, finished: s.total - s.waiting - s.running };
}
