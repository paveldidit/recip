import type { Pixels } from './photo-regions';

/**
 * Grey image for the OCR (decision 222). Tesseract turns a colour image into grey by brightness
 * (luma). Coloured text on a dark background then loses its contrast: KptnCook's orange "25-30 min"
 * on almost black has a luma of about 50 %, and the binarisation drops it. White text survives.
 *
 * Instead the grey value is one colour channel per pixel:
 * - on a dark background (median luma below 50 %) the brightest channel max(R,G,B): orange,
 *   red or green text becomes as light as white text, the dark background stays dark;
 * - on a light background the darkest channel min(R,G,B): coloured text becomes as dark as black
 *   text, the white background stays white.
 *
 * The background is decided per band of rows, because app screenshots mix light photos and dark
 * text areas one above the other. Each row gets the median luma of its pixels; a majority vote over
 * the neighbouring rows smooths the decision into bands (no stripes inside a photo or a text line).
 *
 * Pure pixel logic (no browser), applied on a canvas in `services/ocr.ts`.
 */

/** Median luma (0..255) below which a row counts as dark background. */
export const DARK_BACKGROUND_LUMA = 128;

const luma = (r: number, g: number, b: number) => (r * 299 + g * 587 + b * 114) / 1000;

/** Median luma of every row (sampled, at most about 256 pixels per row). */
export function rowMedianLuma(p: Pixels): Uint8Array {
  const { width, height, data } = p;
  const step = Math.max(1, Math.floor(width / 256));
  const hist = new Uint32Array(256);
  const out = new Uint8Array(height);
  for (let y = 0; y < height; y++) {
    hist.fill(0);
    let n = 0;
    for (let x = 0, i = y * width * 4; x < width; x += step, i += step * 4) {
      hist[Math.round(luma(data[i]!, data[i + 1]!, data[i + 2]!))]!++;
      n++;
    }
    const half = n / 2;
    let seen = 0;
    let v = 0;
    for (; v < 255; v++) {
      seen += hist[v]!;
      if (seen >= half) break;
    }
    out[y] = v;
  }
  return out;
}

/**
 * For every row: does it lie in a band with dark background? Rows vote with their neighbours within
 * `radius` rows (default 2 % of the image width, about half a text line in an app screenshot).
 */
export function darkRows(p: Pixels, radius = Math.max(1, Math.round(p.width * 0.02))): boolean[] {
  const medians = rowMedianLuma(p);
  const { height } = p;
  // prefix sums of dark rows
  const prefix = new Uint32Array(height + 1);
  for (let y = 0; y < height; y++) prefix[y + 1] = prefix[y]! + (medians[y]! < DARK_BACKGROUND_LUMA ? 1 : 0);
  const out: boolean[] = new Array<boolean>(height);
  for (let y = 0; y < height; y++) {
    const a = Math.max(0, y - radius);
    const b = Math.min(height, y + radius + 1);
    const dark = prefix[b]! - prefix[a]!;
    const total = b - a;
    out[y] = dark * 2 === total ? medians[y]! < DARK_BACKGROUND_LUMA : dark * 2 > total;
  }
  return out;
}

/**
 * Writes the channel grey image as RGBA (R = G = B, alpha 255) into `out`. `out` may be `p.data`
 * itself (every pixel only reads its own values after the bands are decided).
 */
export function channelGray(p: Pixels, out: Uint8ClampedArray = new Uint8ClampedArray(p.data.length)): Uint8ClampedArray {
  const { width, height, data } = p;
  const dark = darkRows(p);
  for (let y = 0; y < height; y++) {
    const useMax = dark[y]!;
    for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
      const r = data[i]!;
      const g = data[i + 1]!;
      const b = data[i + 2]!;
      const v = useMax ? Math.max(r, g, b) : Math.min(r, g, b);
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
      out[i + 3] = 255;
    }
  }
  return out;
}
