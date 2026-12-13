import type { CropRect } from '../ocr';

/** Geometry of the movable crop frame (fractions 0..1 of the image). */
export const RATIO = 4 / 3;
/** Smallest frame side in CSS pixels. */
const MIN_PX = 40;

export type Corner = 'nw' | 'ne' | 'sw' | 'se';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Fits a rect into 0..1, keeping its size where possible. */
export function fit(r: CropRect): CropRect {
  const w = Math.min(1, r.w);
  const h = Math.min(1, r.h);
  return { x: clamp(r.x, 0, 1 - w), y: clamp(r.y, 0, 1 - h), w, h };
}

/**
 * Frame centred on a point: 80 % of the image width, in the fixed ratio (4:3 unless given) or
 * square-ish (free). A fixed-ratio frame that would be taller than the image is made narrower.
 */
export function frameAround(px: number, py: number, imgW: number, imgH: number, fixedRatio: boolean, ratio = RATIO): CropRect {
  let wPx = imgW * 0.8;
  if (fixedRatio && wPx / ratio > imgH) wPx = imgH * ratio;
  const hPx = Math.min(imgH, fixedRatio ? wPx / ratio : wPx * 0.8);
  const w = wPx / imgW;
  const h = hPx / imgH;
  return fit({ x: px - w / 2, y: py - h / 2, w, h });
}

/** New rect after dragging a corner by (dx, dy) in fractions of the image. */
export function resizeFrom(corner: Corner, r: CropRect, dx: number, dy: number, imgW: number, imgH: number, fixedRatio: boolean, ratio = RATIO): CropRect {
  const minW = MIN_PX / imgW;
  const minH = MIN_PX / imgH;
  let left = r.x;
  let top = r.y;
  let right = r.x + r.w;
  let bottom = r.y + r.h;
  if (corner.includes('w')) left = clamp(left + dx, 0, right - minW);
  else right = clamp(right + dx, left + minW, 1);
  if (corner.includes('n')) top = clamp(top + dy, 0, bottom - minH);
  else bottom = clamp(bottom + dy, top + minH, 1);
  if (fixedRatio) {
    // height follows width (in pixels); shrink width again if the height runs out of the image
    const wPx = (right - left) * imgW;
    let hFrac = wPx / ratio / imgH;
    const room = corner.includes('n') ? bottom : 1 - top;
    if (hFrac > room) {
      hFrac = room;
      const wFrac = (hFrac * imgH * ratio) / imgW;
      if (corner.includes('w')) left = right - wFrac;
      else right = left + wFrac;
    }
    if (corner.includes('n')) top = bottom - hFrac;
    else bottom = top + hFrac;
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

