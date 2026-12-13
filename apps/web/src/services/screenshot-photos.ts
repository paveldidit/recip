import {
  assignPhotos,
  collectPhotos,
  findPhotoRegions,
  type PhotoRegion,
  type Region,
  type TextBox,
} from './import-lib/photo-regions';
import { cropImage } from './ocr';

/** Width of the copy the photo search works on (enough for edges, cheap to scan). */
const ANALYSIS_WIDTH = 360;

export interface ScreenshotPhoto {
  /** Index of the screenshot it was cut from. */
  page: number;
  region: Region;
  /** The cut-out photo (JPEG, full resolution of the screenshot). */
  blob: Blob;
  /** First text line below the photo: it belongs to the step starting there (decision 189). */
  anchor?: string;
}

async function regionsOf(blob: Blob, lines?: TextBox[]): Promise<PhotoRegion[]> {
  const bmp = await createImageBitmap(blob);
  try {
    const width = Math.min(ANALYSIS_WIDTH, bmp.width);
    const height = Math.max(1, Math.round((bmp.height * width) / bmp.width));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];
    ctx.drawImage(bmp, 0, 0, width, height);
    const img = ctx.getImageData(0, 0, width, height);
    return findPhotoRegions({ width, height, data: img.data }, lines);
  } finally {
    bmp.close();
  }
}

/**
 * Photos inside screenshots (decision 142), in reading order and cut out. A photo seen on two
 * overlapping screenshots is returned once. With `layout` (the OCR lines with positions from
 * `recognizeScreenshots`) photos are also placed by the text below them (decisions 189–191).
 * Never throws: no canvas or a broken image gives [].
 */
export async function findScreenshotPhotos(blobs: Blob[], layout?: TextBox[][]): Promise<ScreenshotPhoto[]> {
  try {
    const pages: PhotoRegion[][] = [];
    for (const [i, b] of blobs.entries()) pages.push(await regionsOf(b, layout?.[i]).catch(() => []));
    const out: ScreenshotPhoto[] = [];
    for (const f of collectPhotos(pages)) {
      const region = { x: f.x, y: f.y, w: f.w, h: f.h };
      out.push({ page: f.page, region, blob: await cropImage(blobs[f.page]!, region), ...(f.anchor ? { anchor: f.anchor } : {}) });
    }
    return out;
  } catch {
    return [];
  }
}

/** Step photos for an import without review screen: only when the photos clearly fit the steps (by the text below them, or by number). */
export async function stepPhotosFromScreenshots(
  blobs: Blob[],
  steps: string[],
  layout?: TextBox[][],
): Promise<{ step: number; blob: Blob }[]> {
  const photos = await findScreenshotPhotos(blobs, layout);
  const target = assignPhotos(photos, steps);
  return photos.flatMap((p, i) => {
    const step = target[i];
    return step === undefined ? [] : [{ step, blob: p.blob }];
  });
}
