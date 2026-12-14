/**
 * Pure logic of the link import with screenshots ("Zeilen zuordnen" on UrlImportPage, decisions 178–179).
 * No React, no storage.
 */
import { isStepTransition, mergeLinkAndScreenshotSteps, type StepMergeResult } from '@recip/shared';
import { assembleRecipe } from '../../../services/import';
import type { ClassifiedLine, LineKind } from '../../../services/import-lib/classify-lines';

/**
 * Screenshot lines for the link import: ingredient lines start as "ignore" (ingredients come from the
 * link, decision 178), title lines too – but only before the first step or transition ("Alles parat?").
 * A "title" after that is a step the link may not have (decision 220).
 */
export function forLink(lines: readonly ClassifiedLine[]): ClassifiedLine[] {
  let stepsBegun = false;
  return lines.map((l) => {
    if (l.kind === 'step' || (l.kind === 'ignore' && isStepTransition(l.text))) stepsBegun = true;
    if (l.kind === 'step' || l.kind === 'ignore') return l;
    const { uncertain: _u, textUncertain: _t, ...rest } = l;
    return { ...rest, kind: l.kind === 'title' && stepsBegun ? 'step' : 'ignore' };
  });
}

export interface LinkAssignment {
  /** The steps built from the screenshot lines, as saved (`assembleRecipe`). */
  shotSteps: string[];
  /** Indices into `shotSteps` appended although they repeat a step: a line of theirs is in `forced`. */
  forceAppend: number[];
  merge: StepMergeResult;
  /** Lines whose step is already in the recipe (link or an earlier screenshot step): shown as "Im Link" (decision 218). */
  inLink: Set<number>;
}

/**
 * Steps of the link plus the screenshot lines: what will be appended, and which lines belong to a
 * step that is not appended because it repeats one. `forced` holds lines the user set to
 * "Zubereitung" although they were marked "Im Link": their step is appended anyway.
 */
export function linkAssignment(linkSteps: readonly string[], lines: readonly ClassifiedLine[], forced: ReadonlySet<number> = new Set()): LinkAssignment {
  const { steps: shotSteps, stepLines } = assembleRecipe([...lines]);
  const forceAppend = stepLines.flatMap((indices, k) => (indices.some((i) => forced.has(i)) ? [k] : []));
  const merge = mergeLinkAndScreenshotSteps(linkSteps, shotSteps, { forceAppend });
  const inLink = new Set<number>();
  merge.repeatOf.forEach((hit, k) => {
    if (hit !== undefined) for (const i of stepLines[k] ?? []) inLink.add(i);
  });
  return { shotSteps, forceAppend, merge, inLink };
}

/**
 * The forced lines after the user picked `kind` for line `index`: "Zubereitung" on a line marked
 * "Im Link" forces its step to be appended, any other kind takes the line out again.
 */
export function updateForced(forced: ReadonlySet<number>, index: number, kind: LineKind, inLink: ReadonlySet<number>): Set<number> {
  const next = new Set(forced);
  if (kind !== 'step') next.delete(index);
  else if (inLink.has(index)) next.add(index);
  return next;
}
