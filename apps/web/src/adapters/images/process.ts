import type { ProcessedImage } from '@recip/shared';
import {
  blobBytes,
  blobToDataUrl,
  encodeWithinBudget,
  imageNames,
  LARGE,
  PLACEHOLDER_WIDTH,
  shortHash,
  THUMB,
  fitWidth,
  type ImageMime,
  type SizeBudget,
} from './encode';

export interface DecodedImage {
  width: number;
  height: number;
  close(): void;
}

/** Decoding + encoding backend (canvas in the browser, fake in tests). */
export interface ImageCodec<D extends DecodedImage = DecodedImage> {
  decode(blob: Blob): Promise<D>;
  /** Must return a blob whose `type` is the format actually produced. */
  encode(img: D, width: number, height: number, mime: ImageMime, quality: number): Promise<Blob>;
}

/** Remembered once per session: can this browser encode WebP? (older iOS Safari can't) */
let webpSupported: boolean | undefined;

export function resetWebpDetection(): void {
  webpSupported = undefined;
}

/**
 * Resizes + re-encodes a photo for a recipe:
 * large ≤1200 px / <150 KB, thumbnail ≤400 px / <30 KB, WebP (JPEG where the
 * canvas can't encode WebP), plus a ~16 px JPEG data-URL placeholder.
 * Re-encoding drops all metadata (EXIF/GPS). EXIF orientation is applied while decoding.
 */
export async function processImage(source: Blob, recipeId: string, codec: ImageCodec, budgets: { large?: SizeBudget; thumb?: SizeBudget } = {}): Promise<ProcessedImage> {
  const img = await codec.decode(source);
  try {
    let mime: ImageMime = webpSupported === false ? 'image/jpeg' : 'image/webp';
    const encode = (w: number, h: number, q: number) => codec.encode(img, w, h, mime, q);

    if (webpSupported === undefined) {
      const probe = await codec.encode(img, 1, 1, 'image/webp', 0.8);
      webpSupported = probe.type === 'image/webp';
      if (!webpSupported) mime = 'image/jpeg';
    }

    const large = await encodeWithinBudget(encode, img, budgets.large ?? LARGE);
    const thumb = await encodeWithinBudget(encode, img, budgets.thumb ?? THUMB);
    const ph = fitWidth(img.width, img.height, PLACEHOLDER_WIDTH);
    const placeholderBlob = await codec.encode(img, ph.width, ph.height, 'image/jpeg', 0.5);

    const hash = await shortHash(await blobBytes(large.blob));
    const { name, thumbName } = imageNames(recipeId, hash, mime);
    return {
      name,
      thumbName,
      blob: retype(large.blob, mime),
      thumbBlob: retype(thumb.blob, mime),
      placeholder: await blobToDataUrl(retype(placeholderBlob, 'image/jpeg')),
      mime,
    };
  } finally {
    img.close();
  }
}

function retype(blob: Blob, mime: string): Blob {
  return blob.type === mime ? blob : new Blob([blob], { type: mime });
}

// ---------------- browser codec ----------------

interface BrowserImage extends DecodedImage {
  source: CanvasImageSource;
}

export const canvasCodec: ImageCodec<BrowserImage> = {
  async decode(blob) {
    if (typeof createImageBitmap === 'function') {
      try {
        // Applies the EXIF orientation (portrait phone photos).
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        return { width: bmp.width, height: bmp.height, source: bmp, close: () => bmp.close() };
      } catch {
        /* fall back to <img> (also respects EXIF orientation in current browsers) */
      }
    }
    const url = URL.createObjectURL(blob);
    const el = new Image();
    el.src = url;
    try {
      await el.decode();
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
    return { width: el.naturalWidth, height: el.naturalHeight, source: el, close: () => URL.revokeObjectURL(url) };
  },

  async encode(img, width, height, mime, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas not available');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = 'white'; // transparent PNGs would turn black in JPEG
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.source, 0, 0, width, height);
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), mime, quality),
    );
  },
};
