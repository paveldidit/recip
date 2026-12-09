/** Pure size/quality selection – testable without a canvas. */

export type ImageMime = 'image/webp' | 'image/jpeg';

export interface SizeBudget {
  /** Maximum width in px (never upscaled). */
  maxWidth: number;
  /** Maximum file size in bytes. */
  maxBytes: number;
  /** Quality steps tried at each size. */
  qualities?: number[];
  /** Factor applied to the width when no quality fits. */
  scaleStep?: number;
  /** Below this width we stop shrinking and take the smallest result. */
  minWidth?: number;
}

export const LARGE: SizeBudget = { maxWidth: 1200, maxBytes: 150 * 1024, minWidth: 480 };
export const THUMB: SizeBudget = { maxWidth: 400, maxBytes: 30 * 1024, minWidth: 160 };
export const PLACEHOLDER_WIDTH = 16;

export type EncodeFn = (width: number, height: number, quality: number) => Promise<Blob>;

export interface EncodeResult {
  blob: Blob;
  width: number;
  height: number;
  quality: number;
}

/** Target size keeping the aspect ratio, never larger than the source. */
export function fitWidth(srcWidth: number, srcHeight: number, maxWidth: number): { width: number; height: number } {
  const width = Math.max(1, Math.min(Math.round(maxWidth), srcWidth));
  const height = Math.max(1, Math.round((srcHeight * width) / srcWidth));
  return { width, height };
}

/**
 * Encodes at the largest allowed width with decreasing quality until the file
 * fits the budget; if no quality fits, shrinks the image and tries again.
 * Returns the first result within budget, or the smallest one tried.
 */
export async function encodeWithinBudget(encode: EncodeFn, src: { width: number; height: number }, budget: SizeBudget): Promise<EncodeResult> {
  const qualities = budget.qualities ?? [0.8, 0.7, 0.6, 0.5];
  const step = budget.scaleStep ?? 0.8;
  const minWidth = Math.min(budget.minWidth ?? 1, src.width);
  let { width, height } = fitWidth(src.width, src.height, budget.maxWidth);
  let smallest: EncodeResult | undefined;
  for (;;) {
    for (const quality of qualities) {
      const blob = await encode(width, height, quality);
      const res = { blob, width, height, quality };
      if (!smallest || blob.size < smallest.blob.size) smallest = res;
      if (blob.size <= budget.maxBytes) return res;
    }
    const next = Math.floor(width * step);
    if (next < minWidth || next === width) return smallest!;
    ({ width, height } = fitWidth(src.width, src.height, next));
  }
}

export function extensionFor(mime: ImageMime): 'webp' | 'jpg' {
  return mime === 'image/webp' ? 'webp' : 'jpg';
}

export function mimeForName(name: string): ImageMime {
  return name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp';
}

/** File names: `<recipeId>-<hash>.<ext>` and `<recipeId>-<hash>-thumb.<ext>`. */
export function imageNames(recipeId: string, hash: string, mime: ImageMime): { name: string; thumbName: string } {
  const ext = extensionFor(mime);
  return { name: `${recipeId}-${hash}.${ext}`, thumbName: `${recipeId}-${hash}-thumb.${ext}` };
}

/** Path of an image file in the data repo. */
export function remoteImagePath(name: string): string {
  return `images/${name}`;
}

export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer());
  // Older engines (and jsdom) – FileReader works everywhere.
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error ?? new Error('read failed'));
    r.readAsArrayBuffer(blob);
  });
}

/** First 12 hex chars of SHA-256. */
export async function shortHash(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 12);
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = await blobBytes(blob);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`;
}
