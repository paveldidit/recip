import { describe, expect, it } from 'vitest';
import {
  assignPhotosToSteps,
  collectPhotos,
  findPhotoRegions,
  hashDistance,
  type Pixels,
} from './photo-regions';

/** Programmatically drawn "screenshots" – no real images in the repository. */
class Canvas implements Pixels {
  data: Uint8ClampedArray;
  constructor(
    public width: number,
    public height: number,
    bg: [number, number, number] = [255, 255, 255],
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
    this.rect(0, 0, width, height, () => bg);
  }
  rect(
    x0: number,
    y0: number,
    w: number,
    h: number,
    colour: (x: number, y: number) => [number, number, number],
  ) {
    for (let y = Math.max(0, y0); y < Math.min(this.height, y0 + h); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.width, x0 + w); x++) {
        const [r, g, b] = colour(x - x0, y - y0);
        const i = (y * this.width + x) * 4;
        this.data[i] = r;
        this.data[i + 1] = g;
        this.data[i + 2] = b;
        this.data[i + 3] = 255;
      }
    }
  }
  /** Lines of "letters": short dark strokes with gaps, like text. */
  text(y0: number, lines: number) {
    for (let l = 0; l < lines; l++) {
      const y = y0 + l * 18;
      for (let x = 16; x < this.width - 40; x += 7)
        if ((x * 7 + l) % 11 !== 0) this.rect(x, y, 4, 11, () => [40, 40, 40]);
    }
  }
  /** Colourful, textured "food photo" (gradient + deterministic noise). */
  photo(x0: number, y0: number, w: number, h: number, seed = 1) {
    let s = seed;
    const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648) * 60;
    // a different coarse pattern per seed, so different photos get different hashes
    const block = (x: number, y: number) =>
      (Math.floor(x / (18 + seed * 9)) + Math.floor(y / (14 + seed * 6))) % 2 ? 70 : 0;
    this.rect(x0, y0, w, h, (x, y) => [
      Math.round(100 + (x / w) * 60 + block(x, y) + rnd()) % 256,
      Math.round(60 + (y / h) * 90 + block(x, y) + rnd()) % 256,
      Math.round(30 + ((x + y) / (w + h)) * 60 + rnd()) % 256,
    ]);
  }
}

describe('findPhotoRegions', () => {
  it('finds a step photo between text and ignores text and a solid button', () => {
    const c = new Canvas(360, 780);
    c.text(20, 4);
    c.photo(16, 120, 328, 200);
    c.text(340, 5);
    c.rect(16, 460, 328, 48, () => [60, 140, 80]); // button
    c.text(540, 6);
    const found = findPhotoRegions(c);
    expect(found).toHaveLength(1);
    const f = found[0]!;
    // pixel-exact edges
    expect([f.x * 360, f.y * 780, f.w * 360, f.h * 780].map(Math.round)).toEqual([
      16, 120, 328, 200,
    ]);
  });

  it('works on a dark background and finds several photos in order', () => {
    const c = new Canvas(360, 900, [24, 24, 28]);
    c.photo(0, 0, 360, 220, 3); // hero photo at the top edge, large enough
    c.photo(16, 300, 328, 180, 5);
    c.photo(16, 560, 328, 180, 7);
    const found = findPhotoRegions(c);
    expect(found.map((f) => [Math.round(f.y * 900), Math.round(f.h * 900)])).toEqual([
      [0, 220],
      [300, 180],
      [560, 180],
    ]);
  });

  it('drops small photos cut off at the bottom edge', () => {
    const c = new Canvas(360, 600);
    c.text(20, 10);
    c.photo(16, 520, 328, 80);
    expect(findPhotoRegions(c)).toEqual([]);
  });

  it('returns nothing for tiny images', () => {
    expect(findPhotoRegions(new Canvas(40, 40))).toEqual([]);
  });
});

describe('collectPhotos', () => {
  it('counts a photo seen on two overlapping screenshots once', () => {
    const a = new Canvas(360, 700);
    a.text(10, 3);
    a.photo(16, 100, 328, 200, 9);
    a.text(330, 4);
    a.photo(16, 440, 328, 200, 11);
    const b = new Canvas(360, 700);
    b.photo(16, 40, 328, 200, 11); // same photo, scrolled up
    b.text(270, 4);
    b.photo(16, 400, 328, 200, 13);
    const pages = [findPhotoRegions(a), findPhotoRegions(b)];
    expect(pages.map((p) => p.length)).toEqual([2, 2]);
    expect(hashDistance(pages[0]![1]!.hash, pages[1]![0]!.hash)).toBeLessThanOrEqual(8);
    const all = collectPhotos(pages);
    expect(all.map((p) => p.page)).toEqual([0, 0, 1]);
  });
});

describe('assignPhotosToSteps', () => {
  it('pairs by order only when the numbers fit', () => {
    expect(assignPhotosToSteps(3, 3)).toEqual([0, 1, 2]);
    expect(assignPhotosToSteps(4, 3)).toEqual([undefined, 0, 1, 2]);
    expect(assignPhotosToSteps(2, 5)).toEqual([undefined, undefined]);
    expect(assignPhotosToSteps(0, 2)).toEqual([]);
  });
});
