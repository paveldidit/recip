import { foldText, titleSimilarity } from '@recip/shared';

function norm(line: string): string {
  return foldText(line).replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Fuzzy equality of two OCR lines (tolerates a few mis-read characters). */
export function sameLine(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (Math.min(na.length, nb.length) < 5) return false;
  return titleSimilarity(na, nb) >= 0.85;
}

function overlapLength(acc: string[], next: string[], skip: number): number {
  const max = Math.min(acc.length, next.length - skip);
  for (let k = max; k >= 1; k--) {
    let ok = true;
    for (let i = 0; i < k; i++) {
      if (!sameLine(acc[acc.length - k + i]!, next[skip + i]!)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    // A single short line (e.g. "Zutaten") is no reliable evidence of an overlap.
    if (k === 1 && norm(next[skip]!).length < 8) continue;
    return k;
  }
  return 0;
}

/**
 * Merges the OCR lines of consecutive screenshots and removes the lines that are
 * visible twice because the screenshots overlap: the longest suffix of the text so
 * far that matches (fuzzy) the beginning of the next page is dropped from the next
 * page. Up to 3 leading lines of a page may be header noise before the overlap.
 */
export function mergeOcrPages(pages: string[][]): string[] {
  const clean = pages.map((p) => p.map((l) => l.trim()).filter(Boolean));
  let acc: string[] = [];
  for (const page of clean) {
    if (acc.length === 0) {
      acc = [...page];
      continue;
    }
    let consumed = 0;
    for (let skip = 0; skip <= 3 && skip < page.length; skip++) {
      const k = overlapLength(acc, page, skip);
      // With skipped header lines we require a clearer overlap (>= 2 lines)
      // …or one long, clearly identical sentence. Without any overlap nothing is skipped:
      // the first lines of the page are new text (feedback 13.12.2026, decision 192).
      if ((skip === 0 && k >= 1) || (skip > 0 && (k >= 2 || (k === 1 && norm(page[skip]!).length >= 25)))) {
        consumed = skip + k;
        break;
      }
    }
    acc.push(...page.slice(consumed));
  }
  return acc;
}
