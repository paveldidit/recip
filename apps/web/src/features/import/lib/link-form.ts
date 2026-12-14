/**
 * Pure logic of the link import with screenshots ("Zeilen zuordnen" on UrlImportPage, decisions 178–179).
 * No React, no storage.
 */
import { isStepTransition } from '@recip/shared';
import type { ClassifiedLine } from '../../../services/import-lib/classify-lines';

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
