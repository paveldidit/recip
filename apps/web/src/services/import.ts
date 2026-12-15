import {
  draftFromImported,
  draftStepIndexes,
  findImportMatch,
  importedStepImages,
  mergeLinkAndScreenshotSteps,
  withStepKeys,
  isUnfinishedImport,
  normalizeUrl,
  PARTIAL_STEPS_ISSUE,
  recipeImageNames,
  sourceKey,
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
import { assembleRecipe, classifyLines, ingredientLines, type ClassifiedLine } from './import-lib/classify-lines';
import { lineBlockStarts, type PagePhoto } from './import-lib/line-blocks';
import { mergeOcrPageLines, type MergedLine } from './import-lib/ocr-merge';
import { assignPhotos, type TextBox } from './import-lib/photo-regions';
import { recognizeImageLines, type OcrLine, type OcrProgress } from './ocr';
import { t } from '../i18n';
import { findScreenshotPhotos, type ScreenshotPhoto } from './screenshot-photos';

export { extractLinks, isChatShareUrl, isKptnCookUrl, isSocialVideoUrl } from './import-lib/links';
export type { LinkExtraction } from './import-lib/links';

/** Review hint for recipes created from OCR text – they always need a human look. */
export const OCR_ISSUE = 'ocr-unchecked';
/** Review hint for an AI-chat answer without JSON that was sorted line by line (decision 223). */
export const TEXT_ISSUE = 'text-unchecked';
/** The source showed only part of the steps (worker warning `partial-steps`, e.g. KptnCook share pages). */
export { PARTIAL_STEPS_ISSUE };

/** `undefined` while loading. */
export function useWorkerConfigured(): boolean | undefined {
  return useLive(async () => !!(await getWorkerConfig()), []);
}

export interface ExistingMatch {
  id: string;
  title: string;
  reason: 'url' | 'title';
  /**
   * true: only an unfinished import of the recipe exists (inbox or "Schritte unvollständig").
   * The new import replaces it without a warning (decision 196).
   */
  draft: boolean;
}

/**
 * Looks for an existing recipe (also in the inbox) with the same source (KptnCook: recipe id) or a
 * very similar title. A finished recipe wins over an unfinished import of it.
 */
export async function findExistingRecipe(candidate: { title?: string; sourceUrl?: string }): Promise<ExistingMatch | undefined> {
  const all = await repos.recipes.all();
  const hit = findImportMatch(candidate, all);
  return hit ? { id: hit.match.id, title: hit.match.title, reason: hit.reason, draft: hit.draft } : undefined;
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
  /**
   * Replace this recipe instead of creating a new one ("Überschreiben", or an unfinished import of the same
   * recipe, decisions 196–197). The id stays, so ratings, favourite, collections and cook log stay too.
   */
  replaceId?: string;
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
 * With `replaceId` the existing recipe is overwritten (see {@link replaceRecipeFromImport}).
 */
export async function saveImportedRecipe(imported: ImportedRecipe, opts: SaveImportedOptions = {}): Promise<Recipe> {
  const [catalog, cuisines, prev] = await Promise.all([
    getCatalog(),
    getCuisines(true),
    opts.replaceId ? repos.recipes.get(opts.replaceId) : undefined,
  ]);
  const draft = draftFromImported(imported, { catalog, cuisineIds: cuisines.map((c) => c.id) });
  const id = prev?.id ?? uuid();
  if (prev) {
    // the repository merges with the stored record: what the import replaces is cleared explicitly
    Object.assign(draft, { image: undefined, imageThumb: undefined, imagePlaceholder: undefined, stepImages: undefined });
    if (!draft.ingredientGroups) draft.ingredientGroups = undefined;
  }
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
  if (prev) {
    // images are immutable: the new files are written first, the old ones go once the recipe is saved
    const keep = new Set(recipeImageNames(rec));
    const old = recipeImageNames(prev).filter((n) => !keep.has(n));
    if (old.length) await images().discardImages(old);
  }
  return rec;
}

/**
 * Overwrites an existing recipe with a new import (decision 197): same id, so ratings
 * (`${recipeId}:${profileId}`), favourite, collection entries and cook log stay. Fields the import
 * brings replace the old ones ({...prev, ...imported}), unknown fields stay; cover and step photos
 * are the new ones. The recipe goes back to "Neu importiert" with fresh review hints.
 */
export function replaceRecipeFromImport(existingId: string, imported: ImportedRecipe, opts: Omit<SaveImportedOptions, 'replaceId'> = {}): Promise<Recipe> {
  return saveImportedRecipe(imported, { ...opts, replaceId: existingId });
}

export type UrlImportOutcome =
  | { kind: 'saved'; recipe: Recipe }
  | { kind: 'duplicate'; existing: ExistingMatch }
  | { kind: 'redirect-screenshot' }
  | { kind: 'error'; code: ImportErrorCode | 'worker-not-configured' | 'network' | 'unknown'; message?: string };

export type UrlFetchOutcome =
  | {
      kind: 'fetched';
      recipe: ImportedRecipe;
      /** The recipe the save replaces: an unfinished import of it, or the one the user chose to overwrite. */
      replaceId?: string;
    }
  | Exclude<UrlImportOutcome, { kind: 'saved' }>;

export interface UrlImportOptions {
  /** "Überschreiben" was chosen for this recipe: no check, the save replaces it (decision 197). */
  replaceId?: string;
}

/**
 * Loads one URL through the worker without saving it (link + screenshots, decision 178).
 * Before loading (link) and after loading (page address, then title) it looks for the recipe
 * (decision 196): a finished recipe stops with `duplicate`, an unfinished import is replaced.
 */
export async function fetchUrlRecipe(url: string, opts: UrlImportOptions = {}): Promise<UrlFetchOutcome> {
  // KptnCook links go to the worker as well: it reads the shared page once and answers
  // `redirect: 'screenshot'` when the page does not contain the whole recipe (DECISIONS Nr. 131).
  let draftId: string | undefined;
  if (!opts.replaceId) {
    const existing = await findExistingRecipe({ sourceUrl: url });
    if (existing && !existing.draft) return { kind: 'duplicate', existing };
    draftId = existing?.id;
  }
  const res = await importFromUrl(url);
  if (!res.ok) {
    if (res.redirect === 'screenshot') return { kind: 'redirect-screenshot' };
    if (res.message === 'worker-not-configured') return { kind: 'error', code: 'worker-not-configured' };
    if (res.error === 'fetch-failed' && res.message === 'network') return { kind: 'error', code: 'network' };
    return { kind: 'error', code: res.error, ...(res.message ? { message: res.message } : {}) };
  }
  const recipe = { ...res.recipe, sourceUrl: res.recipe.sourceUrl ?? url };
  let replaceId = opts.replaceId;
  if (!replaceId) {
    const existing = await findExistingRecipe({ title: recipe.title, sourceUrl: recipe.sourceUrl });
    if (existing && !existing.draft) return { kind: 'duplicate', existing };
    replaceId = existing?.id ?? draftId;
  }
  return { kind: 'fetched', recipe, ...(replaceId ? { replaceId } : {}) };
}

/** Imports one URL end to end (single import screen). */
export async function importUrl(url: string, opts: UrlImportOptions = {}): Promise<UrlImportOutcome> {
  const fetched = await fetchUrlRecipe(url, opts);
  if (fetched.kind !== 'fetched') return fetched;
  try {
    return { kind: 'saved', recipe: await saveImportedRecipe(fetched.recipe, fetched.replaceId ? { replaceId: fetched.replaceId } : {}) };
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
  forceAppend: readonly number[] = [],
): { imported: ImportedRecipe; options: SaveImportedOptions; appended: number } {
  const merge = mergeLinkAndScreenshotSteps(imported.steps, shotSteps, { forceAppend });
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

/**
 * Saves a link recipe completed with the steps read from screenshots (into the inbox); `replaceId` as in
 * {@link saveImportedRecipe}, `forceAppend` (screenshot steps appended although they repeat a step) as in
 * `mergeLinkAndScreenshotSteps` (decision 218).
 */
export async function saveLinkWithScreenshots(
  imported: ImportedRecipe,
  shotSteps: readonly string[],
  photos: readonly ScreenshotPhotoInput[] = [],
  replaceId?: string,
  forceAppend: readonly number[] = [],
): Promise<Recipe> {
  const plan = linkWithScreenshots(imported, shotSteps, photos, forceAppend);
  return saveImportedRecipe(plan.imported, { ...plan.options, ...(replaceId ? { replaceId } : {}) });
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

/**
 * Sorts a list of links into new / duplicate / not importable. Pure w.r.t. the given known sets.
 * Only finished recipes count as duplicates; a link of an unfinished import is queued, and the queue
 * replaces the draft (decision 196).
 */
export function planUrlList(
  urls: string[],
  known: { recipes: { id: string; title: string; sourceUrl?: string; inbox?: boolean; issues?: string[] }[]; queuedUrls: string[] },
): UrlPlan {
  const plan: UrlPlan = { fresh: [], duplicates: [], kptncook: [], invalid: [] };
  const byUrl = new Map<string, { id: string; title: string }>();
  for (const r of known.recipes) if (r.sourceUrl && !isUnfinishedImport(r)) byUrl.set(sourceKey(r.sourceUrl), r);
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
    const existing = byUrl.get(sourceKey(url));
    if (existing) plan.duplicates.push({ url, reason: 'existing', title: existing.title, recipeId: existing.id });
    else if (queued.has(n)) plan.duplicates.push({ url, reason: 'queued' });
    else if (isKptnCookUrl(url)) plan.kptncook.push(url);
    else plan.fresh.push(url);
  }
  return plan;
}

export async function planUrls(urls: string[]): Promise<UrlPlan> {
  const [recipes, jobs] = await Promise.all([repos.recipes.all(), db.importJobs.toArray()]);
  // finished jobs do not block: their recipe is in the list (or an unfinished import the queue replaces)
  const queuedUrls = jobs.filter((j) => j.kind === 'url' && j.url && (j.status === 'queued' || j.status === 'running')).map((j) => j.url!);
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
  /** First line of the merged OCR text, before the classification (title fallback of the queue). */
  firstLine?: string;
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

interface OcrReading {
  pages: OcrLine[][];
  merged: MergedLine[];
}

async function readScreenshots(blobs: Blob[], onProgress?: (p: OcrProgress) => void, signal?: AbortSignal): Promise<OcrReading> {
  const pages = await recognizeImageLines(blobs, onProgress, signal);
  return { pages, merged: mergeOcrPageLines(pages.map((p) => p.map((l) => l.text))) };
}

/**
 * Merged lines → pre-classified for the assignment screen. With line positions each line knows
 * whether it starts a text block (decision 214); `photos` found between two lines start one as well.
 */
function classifyReading({ pages, merged }: OcrReading, photos?: readonly PagePhoto[]): ScreenshotRecognition {
  const starts = lineBlockStarts(merged, pages, photos);
  const c = classifyLines(merged.map((l, k) => (starts[k] === undefined ? l.text : { text: l.text, blockStart: starts[k] })));
  const layout = ocrLayout(pages);
  return {
    lines: c.lines,
    ...(c.servings ? { servings: c.servings } : {}),
    ...(merged[0] !== undefined ? { firstLine: merged[0].text } : {}),
    ...(layout ? { layout } : {}),
  };
}

/** OCR of several screenshots (in order) → merged lines → pre-classified for the assignment screen. */
export async function recognizeScreenshots(
  blobs: Blob[],
  onProgress?: (p: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<ScreenshotRecognition> {
  return classifyReading(await readScreenshots(blobs, onProgress, signal));
}

/** Result of {@link recognizeScreenshotsWithPhotos}. */
export type ScreenshotReading =
  | { kind: 'recognized'; lines: ClassifiedLine[]; servings?: number; photos: ScreenshotPhoto[] }
  /** The OCR found no line at all ("Kein Text erkannt"). */
  | { kind: 'empty' }
  /** Cancelled through `signal`. */
  | { kind: 'aborted' }
  | { kind: 'failed' };

/**
 * The text recognition of the screenshot import and of the link import with screenshots: OCR, then
 * the photo search (photos are placed by the text below them, so they are searched after the OCR,
 * decision 189). No line found gives `empty`; a cancel gives `aborted`. Never throws.
 */
export async function recognizeScreenshotsWithPhotos(
  blobs: Blob[],
  onProgress?: (p: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<ScreenshotReading> {
  try {
    const reading = await readScreenshots(blobs, onProgress, signal);
    const first = classifyReading(reading);
    if (first.lines.length === 0) return { kind: 'empty' };
    const photos = await findScreenshotPhotos(blobs, first.layout);
    // a photo between two lines starts a new block (decision 214)
    const result = photos.length && first.layout ? classifyReading(reading, photos) : first;
    return { kind: 'recognized', lines: result.lines, ...(result.servings ? { servings: result.servings } : {}), photos };
  } catch (e) {
    return { kind: (e as Error | undefined)?.name === 'AbortError' ? 'aborted' : 'failed' };
  }
}

export { assembleRecipe, ingredientLines };

export interface ScreenshotSaveInput {
  title: string;
  servings?: number;
  /** One line per ingredient; `amountUncertain` keeps the "Menge geraten" mark of OCR guesses. */
  ingredients: (string | ImportedIngredientLine)[];
  steps: string[];
  /**
   * Cover photo. A function is called only after the duplicate check, so a pending crop frame is
   * taken over only when the recipe is really saved.
   */
  image?: Blob | (() => Promise<Blob | undefined>);
  /** AI transcription the texts were edited from (keeps times, language …). */
  base?: ImportedRecipe;
  extraIssues?: string[];
  /** Photos cut out of the screenshots, `step` indexes `steps`. */
  stepImages?: { step: number; blob: Blob }[];
  /** "Überschreiben" was chosen for this recipe: no check, the save replaces it (decision 197). */
  replaceId?: string;
}

export type ScreenshotSaveOutcome = { kind: 'saved'; recipe: Recipe } | { kind: 'duplicate'; existing: ExistingMatch };

/**
 * Creates a recipe (inbox) from the assigned/edited screenshot texts. Without `replaceId` the title is
 * compared first, with the same rule as the link import (decision 196): a finished recipe stops with
 * `duplicate`, an unfinished import of it is replaced.
 */
export async function saveScreenshotRecipe(input: ScreenshotSaveInput): Promise<ScreenshotSaveOutcome> {
  let replaceId = input.replaceId;
  if (!replaceId) {
    const existing = await findExistingRecipe({ title: input.title.trim() });
    if (existing && !existing.draft) return { kind: 'duplicate', existing };
    replaceId = existing?.id;
  }
  const image = typeof input.image === 'function' ? await input.image() : input.image;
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
  const recipe = await saveImportedRecipe(imported, {
    ...(image ? { imageBlob: image } : {}),
    ...(input.extraIssues?.length ? { extraIssues: input.extraIssues } : {}),
    ...(input.stepImages?.length ? { stepImageBlobs: input.stepImages } : {}),
    ...(replaceId ? { replaceId } : {}),
  });
  return { kind: 'saved', recipe };
}

// ---------------------------------------------------------------- AI chat (decisions 223–225)

export { readChatAnswer, type ChatReading } from './import-lib/chat-answer';

export interface ChatSaveInput {
  /** What {@link readChatAnswer} found (kind `json` or `text`). */
  recipe: ImportedRecipe;
  /** The recipe was sorted from plain text, not read from JSON: hint "Text prüfen". */
  fromText?: boolean;
  /** Recipe photo chosen on the page; called only after the duplicate check. */
  image?: () => Promise<Blob | undefined>;
  /** "Überschreiben" was chosen for this recipe (decision 197). */
  replaceId?: string;
}

/**
 * Saves a recipe from an AI-chat answer into the inbox, with the duplicate rule of the screenshot import
 * (decisions 196, 207): a finished recipe with the same title stops with `duplicate`, a draft is replaced.
 * No source URL; the source name is "KI-Chat". Images come only from the page (decision 224).
 */
export async function saveChatRecipe(input: ChatSaveInput): Promise<ScreenshotSaveOutcome> {
  const title = input.recipe.title.trim() || t.import.chat.untitled;
  let replaceId = input.replaceId;
  if (!replaceId) {
    const existing = await findExistingRecipe({ title });
    if (existing && !existing.draft) return { kind: 'duplicate', existing };
    replaceId = existing?.id;
  }
  const image = await input.image?.();
  const imported: ImportedRecipe = {
    ...input.recipe,
    title,
    sourceName: t.import.chat.sourceName,
    sourceUrl: undefined,
    imageUrl: undefined,
    stepImages: undefined,
  };
  const recipe = await saveImportedRecipe(imported, {
    ...(image ? { imageBlob: image } : {}),
    ...(input.fromText ? { extraIssues: [TEXT_ISSUE] } : {}),
    ...(replaceId ? { replaceId } : {}),
  });
  return { kind: 'saved', recipe };
}
