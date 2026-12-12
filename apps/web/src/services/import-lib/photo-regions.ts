/**
 * Finds photos inside app screenshots (decision 142), e.g. the photo above each step in a
 * KptnCook screenshot. Pure pixel logic on a small RGBA copy of the screenshot (≈360 px wide),
 * so it runs in tests without a browser.
 *
 * Idea: app screens have a flat background colour. A photo is a large rectangle in which almost
 * no pixel has that background colour and which has many different colours. Text lines always
 * leave background between letters and lines, solid buttons have few colours.
 */

export interface Pixels {
  width: number;
  height: number;
  /** RGBA, row by row (like ImageData.data). */
  data: Uint8ClampedArray;
}

/** Rectangle as fractions of the image size (0..1), like CropRect. */
export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhotoRegion extends Region {
  /** 64-bit average hash (16 hex digits) of the region, to spot the same photo on two screenshots. */
  hash: string;
}

const CELL = 8;
/** A pixel counts as background when every channel is within this distance of the background colour. */
const BG_TOLERANCE = 14;
/** Cells with less background than this are "covered" (photo candidates). */
const CELL_MAX_BG = 0.12;
/** A photo row must have covered cells over this share of the width (in one run). */
const ROW_MIN_RUN = 0.4;
/** Minimum photo height relative to the image width. */
const MIN_HEIGHT = 0.18;
/** Cut-off photos at the top or bottom edge are only kept from this height (relative to the width). */
const MIN_EDGE_HEIGHT = 0.35;
const MIN_WIDTH = 0.4;
const MIN_COLOURS = 48;

function backgroundColour(p: Pixels): [number, number, number] {
  const counts = new Map<number, number>();
  let best = 0;
  let bestKey = 0;
  // sample every 2nd pixel of every 2nd row
  for (let y = 0; y < p.height; y += 2) {
    for (let x = 0; x < p.width; x += 2) {
      const i = (y * p.width + x) * 4;
      const key = ((p.data[i]! >> 3) << 10) | ((p.data[i + 1]! >> 3) << 5) | (p.data[i + 2]! >> 3);
      const c = (counts.get(key) ?? 0) + 1;
      counts.set(key, c);
      if (c > best) {
        best = c;
        bestKey = key;
      }
    }
  }
  return [((bestKey >> 10) << 3) + 4, (((bestKey >> 5) & 31) << 3) + 4, ((bestKey & 31) << 3) + 4];
}

function isBg(p: Pixels, i: number, bg: [number, number, number]): boolean {
  return (
    Math.abs(p.data[i]! - bg[0]) <= BG_TOLERANCE &&
    Math.abs(p.data[i + 1]! - bg[1]) <= BG_TOLERANCE &&
    Math.abs(p.data[i + 2]! - bg[2]) <= BG_TOLERANCE
  );
}

/** Covered cells (true = almost no background), `cols` × `rows`. */
function coveredCells(p: Pixels, bg: [number, number, number]) {
  const cols = Math.floor(p.width / CELL);
  const rows = Math.floor(p.height / CELL);
  const covered: boolean[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < cols; c++) {
      let bgCount = 0;
      for (let y = r * CELL; y < (r + 1) * CELL; y++) {
        for (let x = c * CELL; x < (c + 1) * CELL; x++)
          if (isBg(p, (y * p.width + x) * 4, bg)) bgCount++;
      }
      row.push(bgCount / (CELL * CELL) < CELL_MAX_BG);
    }
    covered.push(row);
  }
  return { cols, rows, covered };
}

function longestRun(row: boolean[]): { start: number; end: number } {
  let best = { start: 0, end: -1 };
  let start = -1;
  row.forEach((v, i) => {
    if (v && start < 0) start = i;
    if ((!v || i === row.length - 1) && start >= 0) {
      const end = v ? i : i - 1;
      if (end - start > best.end - best.start) best = { start, end };
      start = -1;
    }
  });
  return best;
}

function distinctColours(p: Pixels, x0: number, y0: number, x1: number, y1: number): number {
  const seen = new Set<number>();
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * p.width + x) * 4;
      seen.add(((p.data[i]! >> 4) << 8) | ((p.data[i + 1]! >> 4) << 4) | (p.data[i + 2]! >> 4));
    }
  }
  return seen.size;
}

/** 8×8 average hash of a pixel rectangle. */
export function averageHash(p: Pixels, x0: number, y0: number, x1: number, y1: number): string {
  const lum: number[] = [];
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      const ya = Math.floor(y0 + ((y1 - y0) * gy) / 8);
      const yb = Math.max(ya + 1, Math.floor(y0 + ((y1 - y0) * (gy + 1)) / 8));
      const xa = Math.floor(x0 + ((x1 - x0) * gx) / 8);
      const xb = Math.max(xa + 1, Math.floor(x0 + ((x1 - x0) * (gx + 1)) / 8));
      let sum = 0;
      let n = 0;
      for (let y = ya; y < yb; y++) {
        for (let x = xa; x < xb; x++) {
          const i = (y * p.width + x) * 4;
          sum += 0.299 * p.data[i]! + 0.587 * p.data[i + 1]! + 0.114 * p.data[i + 2]!;
          n++;
        }
      }
      lum.push(n ? sum / n : 0);
    }
  }
  const mean = lum.reduce((a, b) => a + b, 0) / lum.length;
  let hex = '';
  for (let k = 0; k < 64; k += 4) {
    let nibble = 0;
    for (let b = 0; b < 4; b++) if (lum[k + b]! > mean) nibble |= 1 << (3 - b);
    hex += nibble.toString(16);
  }
  return hex;
}

/** Number of differing bits of two average hashes. */
export function hashDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

function bgShareRow(
  p: Pixels,
  bg: [number, number, number],
  y: number,
  x0: number,
  x1: number,
): number {
  let n = 0;
  for (let x = x0; x < x1; x++) if (isBg(p, (y * p.width + x) * 4, bg)) n++;
  return n / Math.max(1, x1 - x0);
}

function bgShareCol(
  p: Pixels,
  bg: [number, number, number],
  x: number,
  y0: number,
  y1: number,
): number {
  let n = 0;
  for (let y = y0; y < y1; y++) if (isBg(p, (y * p.width + x) * 4, bg)) n++;
  return n / Math.max(1, y1 - y0);
}

/** Moves the cell-precise edges to the exact pixel where the photo starts or ends (up to one cell). */
function refineEdges(
  p: Pixels,
  bg: [number, number, number],
  r: { x0: number; x1: number; y0: number; y1: number },
) {
  const edge = 0.3;
  let { x0, x1, y0, y1 } = r;
  for (let k = 0; k < CELL && y0 > 0 && bgShareRow(p, bg, y0 - 1, x0, x1) < edge; k++) y0--;
  for (let k = 0; k < CELL && y0 < y1 - 1 && bgShareRow(p, bg, y0, x0, x1) >= edge; k++) y0++;
  for (let k = 0; k < CELL && y1 < p.height && bgShareRow(p, bg, y1, x0, x1) < edge; k++) y1++;
  for (let k = 0; k < CELL && y1 > y0 + 1 && bgShareRow(p, bg, y1 - 1, x0, x1) >= edge; k++) y1--;
  for (let k = 0; k < CELL && x0 > 0 && bgShareCol(p, bg, x0 - 1, y0, y1) < edge; k++) x0--;
  for (let k = 0; k < CELL && x0 < x1 - 1 && bgShareCol(p, bg, x0, y0, y1) >= edge; k++) x0++;
  for (let k = 0; k < CELL && x1 < p.width && bgShareCol(p, bg, x1, y0, y1) < edge; k++) x1++;
  for (let k = 0; k < CELL && x1 > x0 + 1 && bgShareCol(p, bg, x1 - 1, y0, y1) >= edge; k++) x1--;
  return { x0, x1, y0, y1 };
}

/** Photos on one screenshot, top to bottom. */
export function findPhotoRegions(p: Pixels): PhotoRegion[] {
  if (p.width < CELL * 8 || p.height < CELL * 8) return [];
  const bg = backgroundColour(p);
  const { cols, rows, covered } = coveredCells(p, bg);
  const runs = covered.map(longestRun);
  const isPhotoRow = runs.map((r) => r.end - r.start + 1 >= cols * ROW_MIN_RUN);

  const out: PhotoRegion[] = [];
  let r = 0;
  while (r < rows) {
    if (!isPhotoRow[r]) {
      r++;
      continue;
    }
    const top = r;
    // one row without enough cover (e.g. a white plate across the photo) does not end the photo
    while (r < rows && (isPhotoRow[r] || (r + 1 < rows && isPhotoRow[r + 1] && r > top))) r++;
    const bottom = r - 1;
    const heightPx = (bottom - top + 1) * CELL;
    const touchesEdge = top === 0 || bottom >= rows - 1;
    if (heightPx < p.width * (touchesEdge ? MIN_EDGE_HEIGHT : MIN_HEIGHT)) continue;

    // horizontal extent: columns covered in at least half of the band's rows
    let left = cols;
    let right = -1;
    for (let c = 0; c < cols; c++) {
      let n = 0;
      for (let k = top; k <= bottom; k++) if (covered[k]![c]) n++;
      if (n >= (bottom - top + 1) / 2) {
        left = Math.min(left, c);
        right = Math.max(right, c);
      }
    }
    if (right < left || (right - left + 1) * CELL < p.width * MIN_WIDTH) continue;

    const { x0, x1, y0, y1 } = refineEdges(p, bg, {
      x0: left * CELL,
      x1: Math.min(p.width, (right + 1) * CELL),
      y0: top * CELL,
      y1: Math.min(p.height, (bottom + 1) * CELL),
    });
    if (distinctColours(p, x0, y0, x1, y1) < MIN_COLOURS) continue;
    out.push({
      x: x0 / p.width,
      y: y0 / p.height,
      w: (x1 - x0) / p.width,
      h: (y1 - y0) / p.height,
      hash: averageHash(p, x0, y0, x1, y1),
    });
  }
  return out;
}

export interface FoundPhoto extends PhotoRegion {
  /** Index of the screenshot. */
  page: number;
}

/** Photos on several screenshots in reading order; the same photo seen on two overlapping screenshots counts once. */
export function collectPhotos(pages: PhotoRegion[][]): FoundPhoto[] {
  const out: FoundPhoto[] = [];
  pages.forEach((regions, page) => {
    for (const reg of regions) {
      const dup = out.findIndex((o) => o.page !== page && hashDistance(o.hash, reg.hash) <= 8);
      if (dup < 0) out.push({ ...reg, page });
      // keep the more complete view of the same photo
      else if (reg.h > out[dup]!.h * 1.05) out[dup] = { ...reg, page };
    }
  });
  return out;
}

/**
 * Pairs photos with steps by their order. Only when the numbers fit: one photo per step, or one
 * more (the first is then the recipe photo above the title). Otherwise nothing is assigned and the
 * user chooses. Returns the step index per photo (undefined = not used).
 */
export function assignPhotosToSteps(photoCount: number, stepCount: number): (number | undefined)[] {
  const none = new Array<number | undefined>(photoCount).fill(undefined);
  if (photoCount === 0 || stepCount === 0) return none;
  if (photoCount === stepCount) return none.map((_, i) => i);
  if (photoCount === stepCount + 1) return none.map((_, i) => (i === 0 ? undefined : i - 1));
  return none;
}
