import {
  draftFromImported,
  draftStepIndexes,
  findDuplicate,
  importedStepImages,
  mergeLinkAndScreenshotSteps,
  withStepKeys,
  normalizeUrl,
  uuid,
  type ImportedIngredientLine,
  type ImportedRecipe,
  type ImportErrorCode,
  type Recipe,
  type StepImage,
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
import { assignPhotos, type TextBox } from './import-lib/photo-regions';
import { recognizeImageLines, type OcrLine, type OcrProgress } from './ocr';

export { extractLinks, isKptnCookUrl, isSocialVideoUrl } from './import-lib/links';
export type { LinkExtraction } from './import-lib/links';

/** Review hint for recipes created from OCR text – they always need a human look. */
export const OCR_ISSUE = 'ocr-unchecked';
/** The source showed only part of the steps (worker warning `partial-steps`, e.g. KptnCook share pages). */
export const PARTIAL_STEPS_ISSUE = 'steps-incomplete';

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
  /**
   * Local step photos (cut out of screenshots); `step` indexes `imported.steps`.
   * Win over `imported.stepImages` for the same step.
   */
  stepImageBlobs?: { step: number; blob: Blob }[];
}

/** Parallel downloads/encodings of step photos during one import. */
const STEP_IMAGE_CONCURRENCY = 3;

/**
 * Stores the step photos of an import (worker URLs and local blobs) like the cover image.
 * Photos that fail to load are left out; a missing photo never blocks the import.
 */
async function saveStepImages(recipeId: string, imported: ImportedRecipe, blobs: { step: number; blob: Blob }[] = []): Promise<StepImage[]> {
  const draftIndex = draftStepIndexes(imported.steps);
  const local = new Map<number, Blob>();
  for (const b of blobs) {
    const step = draftIndex[b.step];
    if (step !== undefined && !local.has(step)) local.set(step, b.blob);
  }
  type Task = { step: number; blob?: Blob; url?: string };
  const tasks: Task[] = [...local].map(([step, blob]) => ({ step, blob }));
  for (const s of importedStepImages(imported)) if (!local.has(s.step)) tasks.push({ step: s.step, url: s.url });
  const out: StepImage[] = [];
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const task = tasks[next++]!;
      try {
        const fields = task.blob ? await images().saveRecipeImage(recipeId, task.blob) : await images().saveRecipeImageFromUrl(recipeId, task.url!);
        if (fields) out.push({ step: task.step, image: fields.image, imageThumb: fields.imageThumb });
      } catch {
        // skip this photo
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(STEP_IMAGE_CONCURRENCY, tasks.length) }, worker));
  return out;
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
  const stepImages = await saveStepImages(id, imported, opts.stepImageBlobs);
  if (stepImages.length) draft.stepImages = withStepKeys(stepImages, draft.steps);
  let rec = await saveRecipe({ ...draft, id }, { inbox: true });
  const extra = [...(opts.extraIssues ?? []), ...(imported.warnings?.includes('partial-steps') ? [PARTIAL_STEPS_ISSUE] : [])];
  if (extra.length) {
    rec = await repos.recipes.put({ ...rec, issues: [...new Set([...(rec.issues ?? []), ...extra])] });
  }
  return rec;
}

export type UrlImportOutcome =
  | { kind: 'saved'; recipe: Recipe }
  | { kind: 'duplicate'; existing: ExistingMatch }
  | { kind: 'redirect-screenshot' }
  | { kind: 'error'; code: ImportErrorCode | 'worker-not-configured' | 'network' | 'unknown'; message?: string };

export type UrlFetchOutcome =
  | { kind: 'fetched'; recipe: ImportedRecipe }
  | Exclude<UrlImportOutcome, { kind: 'saved' }>;

/**
 * Loads one URL through the worker without saving it (link + screenshots, decision 178).
 * Checks for an existing recipe first (URL, then title) unless `force`.
 */
export async function fetchUrlRecipe(url: string, opts: { force?: boolean } = {}): Promise<UrlFetchOutcome> {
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
  const recipe = { ...res.recipe, sourceUrl: res.recipe.sourceUrl ?? url };
  if (!opts.force) {
    const existing = await findExistingRecipe({ title: recipe.title, sourceUrl: recipe.sourceUrl });
    if (existing) return { kind: 'duplicate', existing };
  }
  return { kind: 'fetched', recipe };
}

/** Imports one URL end to end (single import screen). */
export async function importUrl(url: string, opts: { force?: boolean } = {}): Promise<UrlImportOutcome> {
  const fetched = await fetchUrlRecipe(url, opts);
  if (fetched.kind !== 'fetched') return fetched;
  try {
    return { kind: 'saved', recipe: await saveImportedRecipe(fetched.recipe) };
  } catch (e) {
    return { kind: 'error', code: 'unknown', message: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * The recipe a link + screenshots import will save (decisions 179–181), pure:
 * link steps (with their photos) first, new screenshot steps appended. Ingredients, title, image
 * and times come from the link. When steps were appended, the `partial-steps` warning is dropped
 * and the recipe gets the OCR review hint instead; without new steps it is the plain link import.
 * Photos cut out of the screenshots go to appended steps only, and only when their number fits
 * the screenshot steps (`assignPhotosToSteps`).
 */
/** A photo from the screenshots: the image, or the image with the text line below it (`anchor`, decision 189). */
export type ScreenshotPhotoInput = Blob | { blob: Blob; anchor?: string };

export function linkWithScreenshots(
  imported: ImportedRecipe,
  shotSteps: readonly string[],
  photos: readonly ScreenshotPhotoInput[] = [],
): { imported: ImportedRecipe; options: SaveImportedOptions; appended: number } {
  const merge = mergeLinkAndScreenshotSteps(imported.steps, shotSteps);
  if (merge.appended === 0) return { imported, options: {}, appended: 0 };
  const found = photos.map((p) => (p instanceof Blob ? { blob: p } : p));
  const target = assignPhotos(found, shotSteps);
  const stepImageBlobs: { step: number; blob: Blob }[] = [];
  found.forEach(({ blob }, i) => {
    const shot = target[i];
    const step = shot === undefined ? undefined : merge.shotIndex[shot];
    if (step !== undefined) stepImageBlobs.push({ step, blob });
  });
  const warnings = imported.warnings?.filter((w) => w !== 'partial-steps');
  const { warnings: _drop, ...rest } = imported;
  return {
    imported: { ...rest, steps: merge.steps, ...(warnings?.length ? { warnings } : {}) },
    options: { extraIssues: [OCR_ISSUE], ...(stepImageBlobs.length ? { stepImageBlobs } : {}) },
    appended: merge.appended,
  };
}

/** Saves a link recipe completed with the steps read from screenshots (into the inbox). */
export async function saveLinkWithScreenshots(imported: ImportedRecipe, shotSteps: readonly string[], photos: readonly ScreenshotPhotoInput[] = []): Promise<Recipe> {
  const plan = linkWithScreenshots(imported, shotSteps, photos);
  return saveImportedRecipe(plan.imported, plan.options);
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

/** Number of recipes waiting in the inbox (U35: shown on the start page). */
export function useInboxCount(): number | undefined {
  return useLive(async () => (await repos.recipes.all()).filter((r) => r.inbox && !r.deleted).length, []);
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
  /**
   * Text lines with positions per screenshot, for `findScreenshotPhotos` (decision 189).
   * Missing when the OCR engine delivers no positions.
   */
  layout?: TextBox[][];
}

/** Lines with a position, per page; undefined when no line has one. */
export function ocrLayout(pages: OcrLine[][]): TextBox[][] | undefined {
  if (!pages.some((p) => p.some((l) => l.box))) return undefined;
  return pages.map((p) => p.flatMap((l) => (l.box ? [{ text: l.text, ...l.box, ...(l.confidence !== undefined ? { confidence: l.confidence } : {}) }] : [])));
}

/** OCR of several screenshots (in order) → merged lines → pre-classified for the assignment screen. */
export async function recognizeScreenshots(
  blobs: Blob[],
  onProgress?: (p: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<ScreenshotRecognition> {
  const pages = await recognizeImageLines(blobs, onProgress, signal);
  const c = classifyLines(mergeOcrPages(pages.map((p) => p.map((l) => l.text))));
  const layout = ocrLayout(pages);
  return { lines: c.lines, ...(c.servings ? { servings: c.servings } : {}), ...(layout ? { layout } : {}) };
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
  /** Photos cut out of the screenshots, `step` indexes `steps`. */
  stepImages?: { step: number; blob: Blob }[];
}): Promise<Recipe> {
  const imported: ImportedRecipe = {
    ...input.base,
    title: input.title.trim(),
    ingredients: input.ingredients.map((l) => (typeof l === 'string' ? { text: l } : l)),
    steps: input.steps,
    // the steps were edited by hand: photo indexes of the base would point at the wrong steps
    stepImages: undefined,
    extractor: input.base?.extractor ?? 'ocr',
    ...(input.servings ? { servings: input.servings } : {}),
  };
  return saveImportedRecipe(imported, {
    ...(input.image ? { imageBlob: input.image } : {}),
    ...(input.extraIssues?.length ? { extraIssues: input.extraIssues } : {}),
    ...(input.stepImages?.length ? { stepImageBlobs: input.stepImages } : {}),
  });
}
