import { describe, expect, it } from 'vitest';
import { channelGray, darkRows, rowMedianLuma } from './ocr-gray';
import type { Pixels } from './photo-regions';

type Rgb = [number, number, number];

/** Self-drawn pixels – no real screenshots in the repository. */
class Canvas implements Pixels {
  data: Uint8ClampedArray;
  constructor(
    public width: number,
    public height: number,
    bg: Rgb,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
    this.rect(0, 0, width, height, bg);
  }
  rect(x0: number, y0: number, w: number, h: number, c: Rgb | ((x: number, y: number) => Rgb)) {
    for (let y = y0; y < Math.min(this.height, y0 + h); y++) {
      for (let x = x0; x < Math.min(this.width, x0 + w); x++) {
        const [r, g, b] = typeof c === 'function' ? c(x, y) : c;
        const i = (y * this.width + x) * 4;
        this.data.set([r, g, b, 255], i);
      }
    }
  }
}

const gray = (out: Uint8ClampedArray, p: Pixels, x: number, y: number) => {
  const i = (y * p.width + x) * 4;
  expect(out[i]).toBe(out[i + 1]);
  expect(out[i]).toBe(out[i + 2]);
  expect(out[i + 3]).toBe(255);
  return out[i]!;
};
const luma = ([r, g, b]: Rgb) => (r * 299 + g * 587 + b * 114) / 1000;

const ORANGE: Rgb = [235, 120, 30];
const NEAR_BLACK: Rgb = [24, 24, 26];
const WHITE: Rgb = [255, 255, 255];

/** A "text line": every second column of a strip is ink, like letters with gaps. */
const textLine = (c: Canvas, y: number, h: number, ink: Rgb) => {
  for (let x = 4; x < c.width - 4; x += 2) c.rect(x, y, 1, h, ink);
};

describe('channelGray', () => {
  it('makes orange text on a near-black background light, with more contrast than luma', () => {
    const c = new Canvas(60, 30, NEAR_BLACK);
    textLine(c, 12, 6, ORANGE);
    const out = channelGray(c);
    const text = gray(out, c, 4, 14);
    const bg = gray(out, c, 5, 14);
    expect(text).toBe(235);
    expect(bg).toBe(26);
    expect(text - bg).toBeGreaterThan(luma(ORANGE) - luma(NEAR_BLACK) + 60);
    expect(darkRows(c).every(Boolean)).toBe(true);
  });

  it('makes orange text on a white background dark', () => {
    const c = new Canvas(60, 30, WHITE);
    textLine(c, 12, 6, ORANGE);
    const out = channelGray(c);
    expect(gray(out, c, 4, 14)).toBe(30);
    expect(gray(out, c, 5, 14)).toBe(255);
    expect(darkRows(c).some(Boolean)).toBe(false);
  });

  it('keeps white text on black light and the background dark', () => {
    const c = new Canvas(60, 30, [0, 0, 0]);
    textLine(c, 12, 6, WHITE);
    const out = channelGray(c);
    expect(gray(out, c, 4, 14)).toBe(255);
    expect(gray(out, c, 5, 14)).toBe(0);
  });

  it('keeps black text on white dark', () => {
    const c = new Canvas(60, 30, WHITE);
    textLine(c, 12, 6, [10, 10, 10]);
    const out = channelGray(c);
    expect(gray(out, c, 4, 14)).toBe(10);
    expect(gray(out, c, 5, 14)).toBe(255);
  });

  it('decides per band: light photo, dark text area, light area', () => {
    // 100 px wide like a small screenshot: a bright "photo" on top, a dark step text area in the
    // middle with white and orange lines, a white area with orange text at the bottom
    const c = new Canvas(100, 150, NEAR_BLACK);
    c.rect(0, 0, 100, 50, (x, y) => [200 + ((x * 7 + y * 3) % 50), 180 + ((x * 5) % 60), 150 + ((y * 11) % 80)]);
    textLine(c, 60, 6, WHITE);
    textLine(c, 75, 6, ORANGE);
    c.rect(0, 100, 100, 50, WHITE);
    textLine(c, 120, 6, ORANGE);
    const dark = darkRows(c);
    expect(dark.slice(0, 48).some(Boolean)).toBe(false);
    expect(dark.slice(52, 98).every(Boolean)).toBe(true);
    expect(dark.slice(102).some(Boolean)).toBe(false);
    const out = channelGray(c);
    // photo: darkest channel
    expect(gray(out, c, 10, 10)).toBe(Math.min(...[200 + ((70 + 30) % 50), 180 + (50 % 60), 150 + (110 % 80)]));
    // dark band: white and orange text light, background dark
    expect(gray(out, c, 4, 62)).toBe(255);
    expect(gray(out, c, 4, 77)).toBe(235);
    expect(gray(out, c, 5, 77)).toBe(26);
    // light band: orange text dark, background white
    expect(gray(out, c, 4, 122)).toBe(30);
    expect(gray(out, c, 5, 122)).toBe(255);
  });

  it('keeps a thick light line inside a dark band dark-background (vote of the neighbouring rows)', () => {
    // two rows where most pixels are orange: their own median is light, the band around them is dark
    const c = new Canvas(100, 60, NEAR_BLACK);
    c.rect(0, 29, 80, 2, ORANGE);
    expect(rowMedianLuma(c)[29]).toBeGreaterThan(128);
    expect(darkRows(c)[29]).toBe(true);
    const out = channelGray(c);
    expect(gray(out, c, 10, 29)).toBe(235);
  });

  it('can write into the input array', () => {
    const c = new Canvas(20, 10, NEAR_BLACK);
    c.rect(2, 2, 3, 3, ORANGE);
    const out = channelGray(c, c.data);
    expect(out).toBe(c.data);
    expect(gray(out, c, 3, 3)).toBe(235);
    expect(gray(out, c, 10, 8)).toBe(26);
  });
});
