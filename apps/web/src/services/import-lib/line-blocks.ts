import type { MergedLine } from './ocr-merge';
import type { Region } from './photo-regions';

/**
 * Empty space above a line, in line heights, from which the line starts a new text block (decision 214).
 *
 * Why 1.2: Tesseract's line box spans the letters from ascender to descender (about one font size).
 * Apps set step text with a line height of about 1.3–1.6, so between two lines of one paragraph
 * there are about 0.1–0.6 line heights of space; even double line spacing stays below 1.0. Between
 * two steps there is at least one empty line plus a margin, usually a photo or a step number.
 * 1.2 is above every normal line spacing and below the smallest step spacing.
 */
export const BLOCK_GAP = 1.2;

/** A text line of one screenshot as the OCR delivered it; `box` as fractions of the image size. */
export interface PositionedLine {
  text: string;
  box?: Region;
}

/** A photo found on a screenshot (`findScreenshotPhotos`), position as fractions of the image size. */
export interface PagePhoto {
  page: number;
  region: Region;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Decision 214: does a merged OCR line start a new text block on its screenshot?
 * - true: clearly more space above it than between the lines of a paragraph (BLOCK_GAP), a found
 *   photo between it and the line above, it lies above the previous line (new column), or it is
 *   the first line of a screenshot that does not overlap the previous one;
 * - false: it follows the line above in the same paragraph;
 * - undefined: no positions (an engine without boxes, the line has none) – then the sentence-end
 *   rule of `assembleRecipe` applies.
 *
 * The line above is the previous OCR line of the same screenshot, also when the merge dropped it as
 * part of the overlap with the screenshot before: that is the line directly above on the image.
 */
export function lineBlockStarts(
  merged: readonly MergedLine[],
  pages: readonly (readonly PositionedLine[])[],
  photos: readonly PagePhoto[] = [],
): (boolean | undefined)[] {
  if (!pages.some((p) => p.some((l) => l.box))) return merged.map(() => undefined);
  const lineHeight = pages.map((p) => median(p.flatMap((l) => (l.box && l.box.h > 0 && l.text.trim() ? [l.box.h] : []))));
  return merged.map((line, k) => {
    const lines = pages[line.page] ?? [];
    const box = lines[line.index]?.box;
    if (!box) return undefined;
    let above: Region | undefined;
    for (let i = line.index - 1; i >= 0 && !above; i--) if (lines[i]!.box && lines[i]!.text.trim()) above = lines[i]!.box;
    // first line of a screenshot: a new block unless it is the very first line
    if (!above) return k > 0;
    const aboveBottom = above.y + above.h;
    if (box.y + box.h <= above.y) return true;
    const h = lineHeight[line.page]!;
    if (h > 0 && box.y - aboveBottom > BLOCK_GAP * h) return true;
    const tolerance = h / 2;
    return photos.some((p) => p.page === line.page && p.region.y >= aboveBottom - tolerance && p.region.y + p.region.h <= box.y + tolerance);
  });
}
