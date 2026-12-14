import { describe, expect, it } from 'vitest';
import {
  assignPhotos,
  assignPhotosToSteps,
  collectPhotos,
  findPhotoRegions,
  hashDistance,
  isPatternOrFlat,
  stepHasLine,
  type Pixels,
  type TextBox,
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
  text(y0: number, lines: number, colour: [number, number, number] = [40, 40, 40]) {
    for (let l = 0; l < lines; l++) {
      const y = y0 + l * 18;
      for (let x = 16; x < this.width - 40; x += 7)
        if ((x * 7 + l) % 11 !== 0) this.rect(x, y, 4, 11, () => colour);
    }
  }
  /** A blurred band like the background behind text in KptnCook: slow, smooth colour changes. */
  blurred(y0: number, h: number) {
    this.rect(0, y0, this.width, h, (x, y) => {
      const v = 34 + Math.round(10 * Math.sin((x + y0 + y) / 90) + 6 * Math.cos(y / 60));
      return [v + 6, v + 2, v];
    });
  }
  /** Flat area with a repeated pattern of light icons, as shown for a step without a photo. */
  pattern(y0: number, h: number) {
    this.rect(0, y0, this.width, h, (x, y) => (x % 60 > 20 && x % 60 < 44 && y % 50 > 14 && y % 50 < 36 ? [78, 78, 78] : [48, 48, 48]));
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

describe('collectPhotos with lines below the photos (decision 216)', () => {
  /** A KptnCook-like screen: one full-width photo, a step number over its bottom edge, a step line below. */
  function stepScreen(height: number, photoY: number, seed: number, text: string) {
    const c = new Canvas(360, height);
    c.blurred(0, height);
    c.photo(0, photoY, 360, 200, seed);
    c.rect(160, photoY + 182, 40, 36, () => [20, 20, 20]);
    c.text(photoY + 230, 1, [235, 235, 235]);
    return findPhotoRegions(c, [line(c, text, photoY + 230)]);
  }

  it('keeps two alike photos when different lines are below them', () => {
    // two steps with a cream in the same bowl: nearly the same picture, on a long and a short screenshot
    const pages = [stepScreen(1100, 800, 6, 'Quark und Honig in einer Schüssel glatt rühren.'), stepScreen(600, 10, 6, 'Zitronensaft dazugeben und alles verquirlen.')];
    expect(pages.map((p) => p.length)).toEqual([1, 1]);
    expect(hashDistance(pages[0]![0]!.hash, pages[1]![0]!.hash)).toBeLessThanOrEqual(8);
    expect(collectPhotos(pages).map((p) => [p.page, p.anchor])).toEqual([
      [0, 'Quark und Honig in einer Schüssel glatt rühren.'],
      [1, 'Zitronensaft dazugeben und alles verquirlen.'],
    ]);
  });

  it('counts the same photo with the same line below it once, keeping the first view when both are complete', () => {
    // the short screenshot has a larger share of its height for the photo, but the photo is not larger
    const pages = [stepScreen(1100, 800, 6, 'Quark und Honig in einer Schüssel glatt rühren.'), stepScreen(600, 10, 6, 'Quark und Honig in einer Schussel glatt ruhren.')];
    const all = collectPhotos(pages);
    expect(all.map((p) => p.page)).toEqual([0]);
  });

  it('only compares with the screenshot directly before', () => {
    const shot = (seed: number) => stepScreen(600, 10, seed, 'Den Teig in die Form geben und backen.');
    const pages = [shot(6), shot(7), shot(6)];
    expect(collectPhotos(pages).map((p) => p.page)).toEqual([0, 1, 2]);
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

/** OCR line covering a drawn text line (positions as fractions, like the OCR service delivers them). */
const line = (c: Canvas, text: string, y: number, confidence = 95): TextBox => ({ text, confidence, x: 16 / c.width, y: y / c.height, w: (c.width - 56) / c.width, h: 11 / c.height });

/**
 * A step-by-step app screen as KptnCook shows it: blurred photo behind the text, photo above the
 * step number, text, a bar of round ingredient pictures with labels. All drawn, all text invented.
 */
function appScreen() {
  const c = new Canvas(360, 1100);
  c.blurred(0, 1100);
  const light: [number, number, number] = [235, 235, 235];
  c.text(30, 1, light);
  c.photo(0, 100, 360, 200, 1);
  c.rect(160, 282, 40, 36, () => [20, 20, 20]); // round step number over the bottom edge
  c.text(330, 1, light);
  c.photo(20, 370, 40, 40, 3); // round ingredient pictures (not full width)
  c.photo(80, 370, 40, 40, 4);
  c.text(420, 1, light);
  c.pattern(480, 200); // a step without photo
  c.text(710, 2, light);
  c.photo(0, 800, 360, 200, 2);
  c.text(1030, 1, light);
  const lines = [
    line(c, 'Den Ofen auf 200 Grad vorheizen.', 30),
    line(c, 'Die Zwiebeln schälen und fein würfeln.', 330),
    line(c, '1 Zwiebel', 420),
    line(c, 'Für die Soße Joghurt Dill und', 710),
    line(c, 'Salz verrühren.', 728),
    line(c, 'Alles mischen und servieren.', 1030),
    line(c, 'Xq zz Ah', 900, 30), // letter salad read from a photo
  ];
  return { c, lines };
}

describe('photos placed by the text below them (decisions 189–191)', () => {
  it('finds each photo above its step text and leaves out blurred bands and the pattern', () => {
    const { c, lines } = appScreen();
    const found = findPhotoRegions(c, lines);
    expect(found.map((f) => [Math.round(f.y * 1100), Math.round((f.y + f.h) * 1100), f.anchor])).toEqual([
      [100, 300, 'Die Zwiebeln schälen und fein würfeln.'],
      [800, 1000, 'Alles mischen und servieren.'],
    ]);
  });

  it('gives each photo to the step that starts with its line, and none to the step without photo', () => {
    const { c, lines } = appScreen();
    const found = collectPhotos([findPhotoRegions(c, lines)]);
    // OCR steps as the assignment screen builds them; the first step is cut off (no photo above it on this screen)
    const steps = ['Den Ofen auf 200 Grad vorheizen.', 'Die Zwiebeln schalen und fein wurfeln.', 'Für die Soße Joghurt Dill und Salz verrühren.', 'Alles mischen und servieren.'];
    expect(assignPhotos(found, steps)).toEqual([1, 3]);
  });

  it('counts a repeated pattern and a blurred band as no photo', () => {
    const { c } = appScreen();
    expect(isPatternOrFlat(c, 0, 480, 360, 680)).toBe(true);
    expect(isPatternOrFlat(c, 0, 440, 360, 480)).toBe(true);
    expect(isPatternOrFlat(c, 0, 100, 360, 300)).toBe(false);
  });

  it('ignores a photo without text below it', () => {
    const c = new Canvas(360, 500);
    c.blurred(0, 500);
    c.text(20, 1, [235, 235, 235]);
    c.photo(0, 260, 360, 240, 5); // cut off at the bottom: its step text is on the next screenshot
    const found = findPhotoRegions(c, [line(c, 'Den Ofen auf 200 Grad vorheizen.', 20)]);
    expect(found.every((f) => f.anchor === undefined)).toBe(true);
  });
});

describe('assignPhotos', () => {
  const steps = ['Den Ofen vorheizen und das Blech fetten.', 'Die Zwiebeln schälen und fein würfeln.', 'Alles mischen und servieren.'];

  it('uses the anchor line, also with reading errors, and one photo per step', () => {
    expect(assignPhotos([{ anchor: 'Alles mischen und servieren.' }, { anchor: 'Die Zwiebein schalen und fein' }], steps)).toEqual([2, 1]);
    expect(assignPhotos([{ anchor: 'Alles mischen und servieren.' }, { anchor: 'Alles mischen und servieren.' }], steps)).toEqual([2, undefined]);
  });

  it('gives no photo when the line fits no step or when a photo has no anchor', () => {
    expect(assignPhotos([{ anchor: 'Alles parat?' }, {}, { anchor: 'Den Ofen vorheizen und das' }], steps)).toEqual([undefined, undefined, 0]);
  });

  it('falls back to the order when no photo has an anchor', () => {
    expect(assignPhotos([{}, {}, {}], steps)).toEqual([0, 1, 2]);
    expect(assignPhotos([{}, {}], steps)).toEqual([undefined, undefined]);
  });

  it('matches lines only when they are long enough', () => {
    expect(stepHasLine('Salz dazu.', 'Salz')).toBe(false);
    expect(stepHasLine('Die Zwiebeln schälen und fein würfeln.', 'Die Zwiebeln schalen')).toBe(true);
    expect(stepHasLine('Die Möhren putzen.', 'Die Zwiebeln schalen')).toBe(false);
  });
});
