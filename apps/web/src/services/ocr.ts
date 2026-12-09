import { keepOcrLine } from './import-lib/ocr-clean';

/**
 * OCR in the browser with tesseract.js (German + English). The library and the language
 * data are loaded lazily on first use; the PWA runtime cache keeps the language data.
 */

export interface OcrProgress {
  /** 0-based index of the image currently processed. */
  index: number;
  total: number;
  /** 0..1 over all images. */
  ratio: number;
  status: string;
}

export type OcrEngine = (images: Blob[], onProgress?: (p: OcrProgress) => void, signal?: AbortSignal) => Promise<string[][]>;

const tesseractEngine: OcrEngine = async (images, onProgress, signal) => {
  let current = 0;
  const report = (status: string, within: number) =>
    onProgress?.({ index: current, total: images.length, ratio: Math.min(1, (current + within) / images.length), status });
  const { createWorker } = await import('tesseract.js');
  report('loading', 0);
  const worker = await createWorker(['deu', 'eng'], 1, {
    logger: (m: { status: string; progress: number }) => report(m.status, m.status === 'recognizing text' ? m.progress : 0),
  });
  const pages: string[][] = [];
  try {
    for (current = 0; current < images.length; current++) {
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      // Line confidences let us drop the letter salad Tesseract reads from food photos.
      const { data } = await worker.recognize(images[current]!, {}, { text: true, blocks: true });
      const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
      pages.push(
        lines.length > 0
          ? lines.filter((l) => keepOcrLine(l.text, l.confidence)).map((l) => l.text.trim())
          : data.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
      );
      report('done', 1);
    }
  } finally {
    await worker.terminate();
  }
  return pages;
};

let engine: OcrEngine = tesseractEngine;

/** Replaces the OCR engine (tests). */
export function setOcrEngine(e: OcrEngine | undefined): void {
  engine = e ?? tesseractEngine;
}

/** Recognises the text lines of every image (one array of lines per image, in the given order). */
export function recognizeImages(images: Blob[], onProgress?: (p: OcrProgress) => void, signal?: AbortSignal): Promise<string[][]> {
  return engine(images, onProgress, signal);
}

export interface CropRect {
  /** Fractions of the image size (0..1). */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Cuts a rectangle out of an image and returns it as JPEG. */
export async function cropImage(source: Blob, rect: CropRect, maxSide = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(source);
  try {
    const sx = Math.round(rect.x * bmp.width);
    const sy = Math.round(rect.y * bmp.height);
    const sw = Math.max(1, Math.round(rect.w * bmp.width));
    const sh = Math.max(1, Math.round(rect.h * bmp.height));
    const scale = Math.min(1, maxSide / Math.max(sw, sh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    canvas.getContext('2d')!.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('crop failed'))), 'image/jpeg', 0.9));
  } finally {
    bmp.close();
  }
}

// Test hook for demo/dev builds (e2e): `window.__recipFakeOcr(pages)` replaces the OCR result. Not in production builds.
if (import.meta.env.DEV || import.meta.env.VITE_RECIP_DEMO) {
  (globalThis as { __recipFakeOcr?: (pages: string[][]) => void }).__recipFakeOcr = (pages) => setOcrEngine(async () => pages);
}
