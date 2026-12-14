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

/**
 * Number of lines at `next[skip…]` that repeat the lines of `acc` ending `tail` lines before its end
 * (0 = no overlap). `tail` > 0: the previous screenshot has a few more lines after the repeated
 * part, e.g. the ingredient labels under a step that the next screenshot shows again.
 */
function overlapLength(acc: string[], next: string[], skip: number, tail = 0): number {
  const max = Math.min(acc.length - tail, next.length - skip);
  for (let k = max; k >= 1; k--) {
    let ok = true;
    for (let i = 0; i < k; i++) {
      if (!sameLine(acc[acc.length - tail - k + i]!, next[skip + i]!)) {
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

/** Up to this many lines at the end of a screenshot may follow the part the next one repeats. */
const MAX_TAIL = 6;

/** A line of the merged text and where it comes from (to find its position on the screenshot). */
export interface MergedLine {
  text: string;
  /** Index of the screenshot. */
  page: number;
  /** Index of the line in that screenshot's OCR lines (as given, before empty lines are removed). */
  index: number;
}

/**
 * Merges the OCR lines of consecutive screenshots and removes the lines that are
 * visible twice because the screenshots overlap: the lines at the beginning of the next
 * page that repeat the end of the text so far (fuzzy) are dropped from the next page.
 * Up to 3 leading lines of a page may be header noise before the overlap, and up to
 * MAX_TAIL lines (labels, buttons) may follow the repeated part on the previous page.
 * Without such an overlap the whole page is kept (decision 192).
 * Each kept line keeps its screenshot and line index (decision 214: line positions).
 */
export function mergeOcrPageLines(pages: string[][]): MergedLine[] {
  const clean = pages.map((p, page) => p.flatMap((raw, index) => (raw.trim() ? [{ text: raw.trim(), page, index }] : [])));
  const acc: MergedLine[] = [];
  for (const entries of clean) {
    if (acc.length === 0) {
      acc.push(...entries);
      continue;
    }
    const prev = acc.map((l) => l.text);
    const page = entries.map((l) => l.text);
    let consumed = 0;
    search: for (let tail = 0; tail <= MAX_TAIL && tail < prev.length; tail++) {
      for (let skip = 0; skip <= 3 && skip < page.length; skip++) {
        const k = overlapLength(prev, page, skip, tail);
        // Skipped header lines or trailing lines need a clearer overlap: >= 2 lines
        // or one long, clearly identical sentence.
        const clear = k >= 2 || (k === 1 && norm(page[skip]!).length >= 25);
        if ((skip === 0 && tail === 0 && k >= 1) || clear) {
          consumed = skip + k;
          break search;
        }
      }
    }
    acc.push(...entries.slice(consumed));
  }
  return acc;
}

/** {@link mergeOcrPageLines}, text only. */
export function mergeOcrPages(pages: string[][]): string[] {
  return mergeOcrPageLines(pages).map((l) => l.text);
}
