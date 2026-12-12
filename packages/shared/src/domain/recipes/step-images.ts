import type { ImportedRecipe, ImportedStepImage } from '../../models/imported-recipe';
import type { Recipe, StepImage } from '../../models/recipe';

/**
 * Step photos (decision 140): `Recipe.stepImages` points at steps by index, plus a short key of
 * the step text. The editor keeps the index right while steps are moved, inserted or deleted
 * (`realignSteps` / `moveStepImages`); readers use `resolveStepImages`, which also copes with
 * indexes that went stale because an older app version changed the steps.
 */

function normStep(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Short, stable fingerprint of a step text (FNV-1a, base 36). Whitespace and case do not count. */
export function stepKey(text: string): string {
  let h = 0x811c9dc5;
  const s = normStep(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function words(text: string): Set<string> {
  return new Set(
    normStep(text)
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1),
  );
}

/** Word overlap of two step texts (Dice coefficient, 0..1). */
export function stepSimilarity(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  if (wa.size === 0 || wb.size === 0) return normStep(a) === normStep(b) ? 1 : 0;
  let common = 0;
  for (const w of wa) if (wb.has(w)) common++;
  return (2 * common) / (wa.size + wb.size);
}

const MIN_SIMILARITY = 0.34;

/**
 * Where did each old step go? Returns, per index of `prev`, the index in `next` (or undefined
 * when the step was deleted or rewritten beyond recognition).
 * 1. Unchanged steps in unchanged order (longest common subsequence) are anchors.
 * 2. A step whose text appears unchanged elsewhere was moved.
 * 3. Between two anchors, changed steps are paired by position when the number of steps there
 *    is the same (text edited in place), otherwise by word overlap (a step was split or merged).
 */
export function realignSteps(
  prev: readonly string[],
  next: readonly string[],
): (number | undefined)[] {
  const a = prev.map(normStep);
  const b = next.map(normStep);
  const n = a.length;
  const m = b.length;
  const map: (number | undefined)[] = new Array<number | undefined>(n).fill(undefined);
  if (n === 0 || m === 0) return map;

  // 1. LCS anchors
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i]![j] =
        a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    }
  }
  const used = new Set<number>();
  const anchor: (number | undefined)[] = new Array<number | undefined>(n).fill(undefined);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] === b[j]) {
      anchor[i] = j;
      map[i] = j;
      used.add(j);
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) i++;
    else j++;
  }

  // 2. moved steps (same text, other place)
  for (let i = 0; i < n; i++) {
    if (map[i] !== undefined) continue;
    for (let j = 0; j < m; j++) {
      if (!used.has(j) && a[i] === b[j]) {
        map[i] = j;
        used.add(j);
        break;
      }
    }
  }

  // 3. changed steps, gap by gap between anchors
  let i = 0;
  while (i < n) {
    if (anchor[i] !== undefined) {
      i++;
      continue;
    }
    const start = i;
    while (i < n && anchor[i] === undefined) i++;
    const lo = start > 0 ? anchor[start - 1]! : -1;
    const hi = i < n ? anchor[i]! : m;
    const olds: number[] = [];
    for (let k = start; k < i; k++) if (map[k] === undefined) olds.push(k);
    const news: number[] = [];
    for (let j = lo + 1; j < hi; j++) if (!used.has(j)) news.push(j);
    if (olds.length === 0 || news.length === 0) continue;
    if (olds.length === news.length) {
      olds.forEach((k, x) => {
        map[k] = news[x]!;
        used.add(news[x]!);
      });
      continue;
    }
    const pairs: { k: number; j: number; s: number }[] = [];
    for (const k of olds)
      for (const j of news) pairs.push({ k, j, s: stepSimilarity(prev[k]!, next[j]!) });
    pairs.sort((p, q) => q.s - p.s || p.j - q.j);
    for (const p of pairs) {
      if (p.s < MIN_SIMILARITY) break;
      if (map[p.k] !== undefined || used.has(p.j)) continue;
      map[p.k] = p.j;
      used.add(p.j);
    }
  }
  return map;
}

/**
 * Moves step photos along when the steps change from `prev` to `next`. A photo whose step is
 * gone (or whose new step already has a photo) ends up in `orphaned`.
 */
export function moveStepImages<T extends StepImage>(
  list: readonly T[],
  prev: readonly string[],
  next: readonly string[],
): { kept: T[]; orphaned: T[] } {
  const map = realignSteps(prev, next);
  const kept: T[] = [];
  const orphaned: T[] = [];
  const taken = new Set<number>();
  for (const img of list) {
    const j = map[img.step];
    if (j === undefined || taken.has(j)) orphaned.push(img);
    else {
      taken.add(j);
      kept.push({ ...img, step: j });
    }
  }
  return { kept: kept.sort((x, y) => x.step - y.step), orphaned };
}

/**
 * Step photo per step (index = step index). Photos with a key that no longer matches their step
 * look for the step with that key; otherwise they stay at their index (text edited by an older
 * app version). Photos pointing past the last step are left out.
 */
export function resolveStepImages(
  steps: readonly string[],
  list: readonly StepImage[] | undefined,
): (StepImage | undefined)[] {
  const out: (StepImage | undefined)[] = new Array<StepImage | undefined>(steps.length).fill(
    undefined,
  );
  if (!list?.length) return out;
  const keys = steps.map(stepKey);
  const valid = list.filter(
    (s) => Number.isInteger(s.step) && s.step >= 0 && !!s.image && !!s.imageThumb,
  );
  const rest: StepImage[] = [];
  for (const s of valid) {
    if (s.step < steps.length && (s.key === undefined || s.key === keys[s.step]) && !out[s.step])
      out[s.step] = s;
    else rest.push(s);
  }
  const late: StepImage[] = [];
  for (const s of rest) {
    const j = s.key === undefined ? -1 : keys.findIndex((k, idx) => k === s.key && !out[idx]);
    if (j >= 0) out[j] = s;
    else late.push(s);
  }
  for (const s of late) if (s.step < steps.length && !out[s.step]) out[s.step] = s;
  return out;
}

/** Step photos ready to store: sorted, one per step, each with the key of its step text. */
export function withStepKeys(list: readonly StepImage[], steps: readonly string[]): StepImage[] {
  const seen = new Set<number>();
  return [...list]
    .filter((s) => s.step >= 0 && s.step < steps.length && !seen.has(s.step) && seen.add(s.step))
    .sort((x, y) => x.step - y.step)
    .map((s) => ({ ...s, key: stepKey(steps[s.step]!) }));
}

/** All image files of a recipe (cover + step photos), e.g. to discard them. */
export function recipeImageNames(r: Pick<Recipe, 'image' | 'imageThumb' | 'stepImages'>): string[] {
  const names = [
    r.image,
    r.imageThumb,
    ...(r.stepImages ?? []).flatMap((s) => [s.image, s.imageThumb]),
  ];
  return [...new Set(names.filter((n): n is string => !!n))];
}

/** Upper bound of step photos taken over from one import (data volume on the phone). */
export const MAX_IMPORTED_STEP_IMAGES = 30;

/**
 * Maps `imported.stepImages` to the step indexes of the draft that `draftFromImported` builds
 * (empty steps are dropped there). Leaves out photos of dropped steps, invalid or duplicate URLs,
 * repeats of the cover image and a second photo for the same step.
 */
export function importedStepImages(
  imported: Pick<ImportedRecipe, 'steps' | 'stepImages' | 'imageUrl'>,
): ImportedStepImage[] {
  if (!imported.stepImages?.length) return [];
  const draftIndex = draftStepIndexes(imported.steps);
  const seenUrls = new Set<string>(imported.imageUrl ? [imported.imageUrl] : []);
  const seenSteps = new Set<number>();
  const out: ImportedStepImage[] = [];
  for (const s of imported.stepImages) {
    const step = Number.isInteger(s.step) ? draftIndex[s.step] : undefined;
    if (step === undefined || seenSteps.has(step)) continue;
    if (typeof s.url !== 'string' || !/^https?:\/\//i.test(s.url) || seenUrls.has(s.url)) continue;
    seenUrls.add(s.url);
    seenSteps.add(step);
    out.push({ step, url: s.url });
    if (out.length >= MAX_IMPORTED_STEP_IMAGES) break;
  }
  return out.sort((x, y) => x.step - y.step);
}

/** Index of each imported step in the draft (undefined for empty steps the pipeline drops). */
export function draftStepIndexes(steps: readonly string[]): (number | undefined)[] {
  let n = 0;
  return steps.map((s) => (s.trim() ? n++ : undefined));
}
