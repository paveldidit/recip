import {
  draftFromImported,
  findDuplicate,
  normalizeUrl,
  uuid,
  type ImportedIngredientLine,
  type ImportedRecipe,
  type ImportErrorCode,
  type Recipe,
} from '@recip/shared';
import { repos } from '../repositories';
import { db } from '../data/db';
import { getWorkerConfig, importFromUrl } from '../adapters/import/worker-client';
import { getCatalog } from './catalog';
import { getCuisines } from './settings';
import { images } from './images';
import { deleteRecipe, saveRecipe } from './recipes';
import { useLive } from './live';
import { isKptnCookUrl } from './import-lib/links';
import { assembleRecipe, classifyLines, type ClassifiedLine } from './import-lib/classify-lines';
import { mergeOcrPages } from './import-lib/ocr-merge';
import { recognizeImages, type OcrProgress } from './ocr';

export { extractLinks, isKptnCookUrl } from './import-lib/links';
export type { LinkExtraction } from './import-lib/links';

/** Review hint for recipes created from OCR text – they always need a human look. */
export const OCR_ISSUE = 'ocr-unchecked';

/** `undefined` while loading. */
export function useWorkerConfigured(): boolean | undefined {
  return useLive(async () => !!(await getWorkerConfig()), []);
}

export interface ExistingMatch {
  id: string;
  title: string;
  reason: 'url' | 'title';
  inbox: boolean;
}

/** Looks for an existing recipe (also in the inbox) with the same URL or a very similar title. */
export async function findExistingRecipe(candidate: { title?: string; sourceUrl?: string }): Promise<ExistingMatch | undefined> {
  const all = await repos.recipes.all();
  const hit = findDuplicate(candidate, all);
  return hit ? { id: hit.match.id, title: hit.match.title, reason: hit.reason, inbox: !!hit.match.inbox } : undefined;
}

export interface SaveImportedOptions {
  /** Image downloaded through the worker proxy. Defaults to `imported.imageUrl`. */
  imageUrl?: string;
  /** Local image (cropped screenshot). Wins over `imageUrl`. */
  imageBlob?: Blob;
  /** Extra review hints on top of the automatic ones. */
  extraIssues?: string[];
}

/**
 * The shared tail of every import path:
 * ImportedRecipe → pipeline (parse, match, classify) → image → save into the inbox.
 */
export async function saveImportedRecipe(imported: ImportedRecipe, opts: SaveImportedOptions = {}): Promise<Recipe> {
  const [catalog, cuisines] = await Promise.all([getCatalog(), getCuisines(true)]);
  const draft = draftFromImported(imported, { catalog, cuisineIds: cuisines.map((c) => c.id) });
  const id = uuid();
  try {
    if (opts.imageBlob) Object.assign(draft, await images().saveRecipeImage(id, opts.imageBlob));
    else {
      const url = opts.imageUrl ?? imported.imageUrl;
      if (url) {
        const fields = await images().saveRecipeImageFromUrl(id, url);
        if (fields) Object.assign(draft, fields);
      }
    }
  } catch {
    // a missing picture never blocks the import
  }
  let rec = await saveRecipe({ ...draft, id }, { inbox: true });
  if (opts.extraIssues?.length) {
    rec = await repos.recipes.put({ ...rec, issues: [...new Set([...(rec.issues ?? []), ...opts.extraIssues])] });
  }
  return rec;
}

export type UrlImportOutcome =
  | { kind: 'saved'; recipe: Recipe }
  | { kind: 'duplicate'; existing: ExistingMatch }
  | { kind: 'redirect-screenshot' }
  | { kind: 'error'; code: ImportErrorCode | 'worker-not-configured' | 'network' | 'unknown'; message?: string };

/** Imports one URL end to end (single import screen). */
export async function importUrl(url: string, opts: { force?: boolean } = {}): Promise<UrlImportOutcome> {
  // KptnCook links go to the worker as well: it reads the shared page once and answers
  // `redirect: 'screenshot'` when the page does not contain the whole recipe (DECISIONS Nr. 131).
  if (!opts.force) {
    const existing = await findExistingRecipe({ sourceUrl: url });
    if (existing) return { kind: 'duplicate', existing };
  }
  const res = await importFromUrl(url);
  if (!res.ok) {
    if (res.redirect === 'screenshot') return { kind: 'redirect-screenshot' };
    if (res.message === 'worker-not-configured') return { kind: 'error', code: 'worker-not-configured' };
    if (res.error === 'fetch-failed' && res.message === 'network') return { kind: 'error', code: 'network' };
    return { kind: 'error', code: res.error, ...(res.message ? { message: res.message } : {}) };
  }
  const imported = { ...res.recipe, sourceUrl: res.recipe.sourceUrl ?? url };
  if (!opts.force) {
    const existing = await findExistingRecipe({ title: imported.title, sourceUrl: imported.sourceUrl });
    if (existing) return { kind: 'duplicate', existing };
  }
  try {
    return { kind: 'saved', recipe: await saveImportedRecipe(imported) };
  } catch (e) {
    return { kind: 'error', code: 'unknown', message: e instanceof Error ? e.message : String(e) };
  }
}

// ---------------------------------------------------------------- bulk preview

export interface UrlPlan {
  /** New links that will be queued. */
  fresh: string[];
  /** Links that are skipped because they are already known. */
  duplicates: { url: string; reason: 'existing' | 'batch' | 'queued'; title?: string; recipeId?: string }[];
  /** KptnCook links: not importable by link, screenshots needed. */
  kptncook: string[];
  invalid: string[];
}

export function isHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Sorts a list of links into new / duplicate / not importable. Pure w.r.t. the given known sets. */
export function planUrlList(
  urls: string[],
  known: { recipes: { id: string; title: string; sourceUrl?: string }[]; queuedUrls: string[] },
): UrlPlan {
  const plan: UrlPlan = { fresh: [], duplicates: [], kptncook: [], invalid: [] };
  const byUrl = new Map<string, { id: string; title: string }>();
  for (const r of known.recipes) if (r.sourceUrl) byUrl.set(normalizeUrl(r.sourceUrl), r);
  const queued = new Set(known.queuedUrls.map(normalizeUrl));
  const seen = new Set<string>();
  for (const url of urls) {
    if (!isHttpUrl(url)) {
      plan.invalid.push(url);
      continue;
    }
    const n = normalizeUrl(url);
    if (seen.has(n)) {
      plan.duplicates.push({ url, reason: 'batch' });
      continue;
    }
    seen.add(n);
    const existing = byUrl.get(n);
    if (existing) plan.duplicates.push({ url, reason: 'existing', title: existing.title, recipeId: existing.id });
    else if (queued.has(n)) plan.duplicates.push({ url, reason: 'queued' });
    else if (isKptnCookUrl(url)) plan.kptncook.push(url);
    else plan.fresh.push(url);
  }
  return plan;
}

export async function planUrls(urls: string[]): Promise<UrlPlan> {
  const [recipes, jobs] = await Promise.all([repos.recipes.all(), db.importJobs.toArray()]);
  const queuedUrls = jobs.filter((j) => j.kind === 'url' && j.url && j.status !== 'failed' && j.status !== 'duplicate').map((j) => j.url!);
  return planUrlList(urls, { recipes, queuedUrls });
}

// ---------------------------------------------------------------- inbox

export function useInboxRecipes(): Recipe[] | undefined {
  return useLive(async () => (await repos.recipes.all()).filter((r) => r.inbox).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), []);
}

/** Number of unmatched (unknown) ingredients of a recipe. */
export function unknownIngredientCount(r: Pick<Recipe, 'ingredients'>): number {
  return r.ingredients.filter((i) => !i.ingredientId && !i.optional).length;
}

/**
 * Takes one recipe out of the inbox (keeps it). Note: repositories merge on put, so the
 * flags are overwritten explicitly instead of deleted.
 */
export async function acceptInboxRecipe(id: string): Promise<void> {
  await repos.recipes.patch(id, { inbox: false, issues: undefined });
}

/** One tap: everything without review hints leaves the inbox. Returns the number of accepted recipes. */
export async function acceptCleanInboxRecipes(): Promise<number> {
  const clean = (await repos.recipes.all()).filter((r) => r.inbox && !(r.issues && r.issues.length));
  await repos.recipes.putMany(clean.map((r) => ({ ...r, inbox: false })));
  return clean.length;
}

export async function discardInboxRecipe(id: string): Promise<void> {
  await deleteRecipe(id);
}

// ---------------------------------------------------------------- screenshots

export interface ScreenshotRecognition {
  lines: ClassifiedLine[];
  servings?: number;
}

/** OCR of several screenshots (in order) → merged lines → pre-classified for the assignment screen. */
export async function recognizeScreenshots(
  blobs: Blob[],
  onProgress?: (p: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<ScreenshotRecognition> {
  const pages = await recognizeImages(blobs, onProgress, signal);
  const c = classifyLines(mergeOcrPages(pages));
  return { lines: c.lines, ...(c.servings ? { servings: c.servings } : {}) };
}

export { assembleRecipe };

/** Creates a recipe (inbox) from the assigned/edited screenshot texts. */
export async function saveScreenshotRecipe(input: {
  title: string;
  servings?: number;
  /** One line per ingredient; `amountUncertain` keeps the "Menge geraten" mark of OCR guesses. */
  ingredients: (string | ImportedIngredientLine)[];
  steps: string[];
  image?: Blob;
  /** AI transcription the texts were edited from (keeps times, language …). */
  base?: ImportedRecipe;
  extraIssues?: string[];
}): Promise<Recipe> {
  const imported: ImportedRecipe = {
    ...input.base,
    title: input.title.trim(),
    ingredients: input.ingredients.map((l) => (typeof l === 'string' ? { text: l } : l)),
    steps: input.steps,
    extractor: input.base?.extractor ?? 'ocr',
    ...(input.servings ? { servings: input.servings } : {}),
  };
  return saveImportedRecipe(imported, {
    ...(input.image ? { imageBlob: input.image } : {}),
    ...(input.extraIssues?.length ? { extraIssues: input.extraIssues } : {}),
  });
}
