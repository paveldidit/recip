import { foldText } from '../ingredients/normalize';

/**
 * Link + screenshots as one import (decision 179): a shared page (e.g. KptnCook) delivers only the
 * first steps, screenshots of the app deliver the rest – usually starting with a step the page
 * already has. The link steps stay exactly as they are (their photos point at them by index);
 * screenshot steps are appended in their order (without their own step numbers), except those that repeat a link step or an
 * already appended step. "Repeat" is decided on normalised text, so OCR errors and a step cut off
 * at the edge of a screenshot still count as the same step.
 */

/** Dice coefficient on character bigrams at or above this: same step (OCR errors allowed). */
export const STEP_DUPLICATE_SIMILARITY = 0.8;
/** Share of a shorter text's bigrams found in the longer one at or above this: a cut-off piece of it. */
export const STEP_FRAGMENT_CONTAINMENT = 0.85;
/** Fragments shorter than this (normalised characters) are not compared by containment. */
const MIN_FRAGMENT_LENGTH = 15;

/** Lower-case, umlauts folded, leading step numbers ("3.", "Schritt 3", "Step 3:") and punctuation removed. */
export function normalizeStepText(text: string): string {
  return foldText(text)
    .replace(/^\s*(?:(?:schritt|step)\s*)?\d{1,2}\s*(?:[.):]|von\s+\d+|of\s+\d+)?\s+/, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Removes a leading step number ("3.", "3)", "Schritt 3:") – the numbers of the screenshots do not fit the merged list. */
export function stripStepNumber(text: string): string {
  return text.replace(/^\s*(?:(?:schritt|step)\s*\d{1,2}\s*[.):]?|\d{1,2}\s*[.)])\s+/i, '').trim();
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = ` ${s} `;
  for (let i = 0; i < t.length - 1; i++) {
    const g = t.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

function common(a: Map<string, number>, b: Map<string, number>): number {
  let n = 0;
  for (const [g, c] of a) n += Math.min(c, b.get(g) ?? 0);
  return n;
}

const size = (m: Map<string, number>) => [...m.values()].reduce((x, y) => x + y, 0);

/**
 * True when `shot` (a step read from a screenshot) repeats `known`: nearly the same text, or a
 * piece of it (the screenshot cut the step off). A screenshot step that is much *longer* than
 * `known` is not a repeat: it may hold the known step plus the next one.
 */
export function isRepeatedStep(shot: string, known: string): boolean {
  const a = normalizeStepText(shot);
  const b = normalizeStepText(known);
  if (!a || !b) return false;
  if (a === b) return true;
  const A = bigrams(a);
  const B = bigrams(b);
  const sa = size(A);
  const sb = size(B);
  const shared = common(A, B);
  if ((2 * shared) / (sa + sb) >= STEP_DUPLICATE_SIMILARITY) return true;
  return a.length >= MIN_FRAGMENT_LENGTH && a.length <= b.length && shared / sa >= STEP_FRAGMENT_CONTAINMENT;
}

export interface StepMergeResult {
  /** Link steps unchanged, then the appended screenshot steps. */
  steps: string[];
  /** Number of link steps at the start of `steps`. */
  linkCount: number;
  /** Number of appended screenshot steps. */
  appended: number;
  /** Per screenshot step: its index in `steps`, or undefined when it was skipped as a repeat. */
  shotIndex: (number | undefined)[];
  /** Per screenshot step: index in `steps` of the step it repeats (undefined when appended or empty). */
  repeatOf: (number | undefined)[];
}

export interface StepMergeOptions {
  /**
   * Indices of screenshot steps that are appended even when they repeat a known step: the user
   * assigned a line marked "Im Link" to "Zubereitung" again (decision 218). Empty steps stay skipped.
   */
  forceAppend?: Iterable<number>;
}

/** Appends the screenshot steps to the link steps, skipping steps that are already there. Pure. */
export function mergeLinkAndScreenshotSteps(linkSteps: readonly string[], shotSteps: readonly string[], options: StepMergeOptions = {}): StepMergeResult {
  const forced = new Set(options.forceAppend ?? []);
  const steps = [...linkSteps];
  const shotIndex: (number | undefined)[] = [];
  const repeatOf: (number | undefined)[] = [];
  for (const [k, raw] of shotSteps.entries()) {
    const text = stripStepNumber(raw);
    if (!normalizeStepText(text)) {
      shotIndex.push(undefined);
      repeatOf.push(undefined);
      continue;
    }
    const hit = forced.has(k) ? -1 : steps.findIndex((known) => isRepeatedStep(text, known));
    if (hit >= 0) {
      shotIndex.push(undefined);
      repeatOf.push(hit);
      continue;
    }
    shotIndex.push(steps.length);
    repeatOf.push(undefined);
    steps.push(text);
  }
  return { steps, linkCount: linkSteps.length, appended: steps.length - linkSteps.length, shotIndex, repeatOf };
}
