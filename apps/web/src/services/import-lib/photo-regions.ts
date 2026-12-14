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
  /**
   * Height divided by width of the region in pixels. Unlike `h` (a fraction of the screenshot height)
   * it can be compared between screenshots of different heights (decision 216).
   */
  aspect?: number;
  /**
   * First text line directly below the photo (decision 189). The photo belongs to the step that
   * starts with this line. Only set when the OCR delivered line positions.
   */
  anchor?: string;
}

/** An OCR text line with its position, as fractions of the image size (like Region). */
export interface TextBox extends Region {
  text: string;
  /** 0..100; lines below MIN_TEXT_CONFIDENCE are not used as text (letter salad from photos). */
  confidence?: number;
}

/** Why a photo candidate was dropped (or `kept`), for tracing the photo search in tests and debugging. */
export type PhotoVerdict = 'kept' | 'small' | 'narrow' | 'colours' | 'flat' | 'pattern' | 'edges' | 'no-bottom-edge' | 'no-top-edge';

export interface PhotoTraceEntry {
  /** `anchor`: found by the text below (decision 189); `flat`: flat-background search (decisions 142, 190). */
  search: 'anchor' | 'flat';
  verdict: PhotoVerdict;
  /** Pixel rows of the candidate on the analysis copy (unknown edges are -1). */
  y0: number;
  y1: number;
  /** The text line below (anchor search). */
  line?: string;
  /** Measurements of the pattern rule (decision 191). */
  detail?: number;
  colourShare?: number;
}

export type PhotoTrace = (entry: PhotoTraceEntry) => void;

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

/** Photos found by the flat-background search (decision 142), split at hard edges and text lines (decision 190). */
function flatBackgroundRegions(p: Pixels, text: TextRows | undefined, trace?: PhotoTrace): PhotoRegion[] {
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
    if (heightPx < p.width * (touchesEdge ? MIN_EDGE_HEIGHT : MIN_HEIGHT)) {
      trace?.({ search: 'flat', verdict: 'small', y0: top * CELL, y1: (bottom + 1) * CELL });
      continue;
    }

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
    if (right < left || (right - left + 1) * CELL < p.width * MIN_WIDTH) {
      trace?.({ search: 'flat', verdict: 'narrow', y0: top * CELL, y1: (bottom + 1) * CELL });
      continue;
    }

    const { x0, x1, y0, y1 } = refineEdges(p, bg, {
      x0: left * CELL,
      x1: Math.min(p.width, (right + 1) * CELL),
      y0: top * CELL,
      y1: Math.min(p.height, (bottom + 1) * CELL),
    });
    for (const band of splitBand(p, text, x0, x1, y0, y1)) {
      const edgeTouch = band.y0 <= 0 || band.y1 >= p.height;
      const drop = (verdict: PhotoVerdict, m: { detail?: number; colourShare?: number } = {}) =>
        trace?.({ search: 'flat', verdict, y0: band.y0, y1: band.y1, ...m });
      if (band.y1 - band.y0 < p.width * (edgeTouch ? MIN_EDGE_HEIGHT : MIN_HEIGHT)) {
        drop('small');
        continue;
      }
      if (distinctColours(p, x0, band.y0, x1, band.y1) < MIN_COLOURS) {
        drop('colours');
        continue;
      }
      const pattern = patternVerdict(p, x0, band.y0, x1, band.y1);
      const m = { detail: pattern.detail, colourShare: pattern.colourShare };
      if (pattern.verdict !== 'kept') {
        drop(pattern.verdict, m);
        continue;
      }
      // with OCR positions the search is stricter: a photo has a hard edge at its top and bottom
      if (text && (!(band.y0 <= 0 || edgeShare(p, band.y0, x0, x1) >= SIDE_EDGE_SHARE) || !(band.y1 >= p.height || edgeShare(p, band.y1, x0, x1) >= SIDE_EDGE_SHARE))) {
        drop('edges', m);
        continue;
      }
      drop('kept', m);
      out.push({
        x: x0 / p.width,
        y: band.y0 / p.height,
        w: (x1 - x0) / p.width,
        h: (band.y1 - band.y0) / p.height,
        hash: averageHash(p, x0, band.y0, x1, band.y1),
        aspect: (band.y1 - band.y0) / (x1 - x0),
      });
    }
  }
  return out;
}


// ---------------------------------------------------------------- edges, detail, text (decisions 189–191)

/** Brightness step (0..255) between two neighbouring rows that counts as an edge in one column. */
const EDGE_STEP = 12;
/** Bottom edge of a photo: share of the columns with an edge in the same row. */
const BOTTOM_EDGE_SHARE = 0.8;
/** Top edge of a photo (often weaker: dark photo top on a dark blurred band). */
const TOP_EDGE_SHARE = 0.7;
/** Edge at the top or bottom of a flat-background photo when OCR positions are known. */
const SIDE_EDGE_SHARE = 0.6;
/** Hard edge inside a flat-background region where it is split (next to a blurred band). */
const SPLIT_EDGE_SHARE = 0.85;
/** Mean brightness difference of neighbouring pixels: below this a band is blurred or flat. */
const BLURRED_DETAIL = 2.5;
/** A photo has at least this much detail on average. */
const MIN_PHOTO_DETAIL = 3;
/** A pattern or flat area: its 4 most frequent colours cover this share of the pixels. */
const PATTERN_COLOUR_SHARE = 0.75;
/** The step text starts at most this far below the photo (relative to the width). */
const MAX_ANCHOR_GAP = 0.3;
/** OCR lines below this confidence are not used as text. */
const MIN_TEXT_CONFIDENCE = 70;

function lum(p: Pixels, x: number, y: number): number {
  const i = (y * p.width + x) * 4;
  return 0.299 * p.data[i]! + 0.587 * p.data[i + 1]! + 0.114 * p.data[i + 2]!;
}

/** Share of the columns x0..x1 in which the brightness jumps between row y-1 and row y. */
function edgeShare(p: Pixels, y: number, x0 = 0, x1 = p.width): number {
  if (y <= 0 || y >= p.height || x1 <= x0) return 0;
  let n = 0;
  for (let x = x0; x < x1; x++) if (Math.abs(lum(p, x, y) - lum(p, x, y - 1)) > EDGE_STEP) n++;
  return n / (x1 - x0);
}

/** Mean brightness difference of horizontally neighbouring pixels in rows y0..y1 (sharp photo: high, blur: low). */
function detail(p: Pixels, y0: number, y1: number, x0 = 0, x1 = p.width): number {
  const a = Math.max(0, y0);
  const b = Math.min(p.height, y1);
  if (b <= a || x1 - x0 < 2) return 0;
  let sum = 0;
  for (let y = a; y < b; y++) for (let x = x0 + 1; x < x1; x++) sum += Math.abs(lum(p, x, y) - lum(p, x - 1, y));
  return sum / ((b - a) * (x1 - x0 - 1));
}

/**
 * Decision 191: an area with hardly any detail (blurred band) or made of a few colours repeated
 * (a pattern of icons instead of a photo, as KptnCook shows for steps without a photo) is no photo.
 */
export function isPatternOrFlat(p: Pixels, x0: number, y0: number, x1: number, y1: number): boolean {
  return patternVerdict(p, x0, y0, x1, y1).verdict !== 'kept';
}

/** The measurements behind {@link isPatternOrFlat}. */
function patternVerdict(p: Pixels, x0: number, y0: number, x1: number, y1: number): { verdict: 'kept' | 'flat' | 'pattern'; detail: number; colourShare: number } {
  const d = detail(p, y0, y1, x0, x1);
  const colourShare = topColourShare(p, x0, y0, x1, y1);
  if (d < MIN_PHOTO_DETAIL) return { verdict: 'flat', detail: d, colourShare };
  return { verdict: colourShare >= PATTERN_COLOUR_SHARE ? 'pattern' : 'kept', detail: d, colourShare };
}

/** Share of the pixels covered by the 4 most frequent colours (4 bits per channel). */
function topColourShare(p: Pixels, x0: number, y0: number, x1: number, y1: number): number {
  const counts = new Map<number, number>();
  let total = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * p.width + x) * 4;
      const key = ((p.data[i]! >> 4) << 8) | ((p.data[i + 1]! >> 4) << 4) | (p.data[i + 2]! >> 4);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      total++;
    }
  }
  const top = [...counts.values()].sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0);
  return total > 0 ? top / total : 0;
}

/** Reliable OCR lines of one screenshot in pixel rows, top to bottom. */
interface TextRow {
  text: string;
  top: number;
  bottom: number;
  /** Has words (≥ 3 letters): can start a step. */
  words: boolean;
}
type TextRows = TextRow[];

function textRows(p: Pixels, lines: readonly TextBox[] | undefined): TextRows | undefined {
  if (!lines) return undefined;
  return lines
    .filter((l) => (l.confidence ?? 100) >= MIN_TEXT_CONFIDENCE && l.text.trim() && !/^\s*\d{1,2}\s*$/.test(l.text))
    .map((l) => ({
      text: l.text.trim(),
      top: Math.max(0, Math.round(l.y * p.height)),
      bottom: Math.min(p.height, Math.round((l.y + l.h) * p.height)),
      words: ((l.text.match(/\p{L}/gu) ?? []).length >= 3),
    }))
    .sort((a, b) => a.top - b.top);
}

/**
 * Splits a flat-background region at hard edges next to a blurred band (KptnCook shows blurred
 * photos behind text and ingredient bars, decision 190) and leaves out rows with OCR text.
 */
function splitBand(p: Pixels, text: TextRows | undefined, x0: number, x1: number, y0: number, y1: number): { y0: number; y1: number }[] {
  const cuts: number[] = [];
  for (let y = y0 + 2; y < y1 - 2; y++) {
    if (edgeShare(p, y, x0, x1) < SPLIT_EDGE_SHARE) continue;
    if (detail(p, y - 6, y, x0, x1) < BLURRED_DETAIL || detail(p, y, y + 6, x0, x1) < BLURRED_DETAIL) {
      cuts.push(y);
      y += 2;
    }
  }
  let bands: { y0: number; y1: number }[] = [];
  let from = y0;
  for (const c of cuts) {
    bands.push({ y0: from, y1: c });
    from = c;
  }
  bands.push({ y0: from, y1 });
  for (const t of text ?? []) {
    bands = bands.flatMap((b) => {
      if (t.bottom <= b.y0 || t.top >= b.y1) return [b];
      return [
        { y0: b.y0, y1: t.top },
        { y0: t.bottom, y1: b.y1 },
      ].filter((x) => x.y1 - x.y0 > 0);
    });
  }
  return bands;
}

/**
 * Decision 189: photos placed by the text below them. For each text line that starts a block, the
 * photo is the band ending at the last hard edge (across the whole width) at most MAX_ANCHOR_GAP above
 * the line and starting at the topmost hard edge below the previous text with a blurred or flat
 * band above it. Nothing is returned for a line when that is unclear.
 */
function anchoredPhotos(p: Pixels, rows: TextRows, trace?: PhotoTrace): PhotoRegion[] {
  const out: PhotoRegion[] = [];
  const shares = new Float32Array(p.height);
  for (let y = 1; y < p.height; y++) shares[y] = edgeShare(p, y);
  rows.forEach((line, i) => {
    if (!line.words) return;
    const prev = rows.slice(0, i).filter((r) => r.bottom <= line.top).pop();
    const upper = prev ? prev.bottom : 0;
    const lo = Math.max(upper + 1, Math.floor(line.top - p.width * MAX_ANCHOR_GAP));
    // the last hard edge above the text (an edge inside the photo can be just as hard)
    let bottom = -1;
    for (let y = Math.min(line.top, p.height - 1); y >= lo; y--) {
      if (shares[y]! >= BOTTOM_EDGE_SHARE) {
        bottom = y;
        // the transition may span two rows: take the stronger one
        if (y - 1 >= lo && shares[y - 1]! > shares[y]!) bottom = y - 1;
        break;
      }
    }
    if (bottom < 0) {
      trace?.({ search: 'anchor', verdict: 'no-bottom-edge', y0: -1, y1: -1, line: line.text });
      return;
    }
    let top = -1;
    for (let y = upper + 1; y <= bottom - p.width * MIN_HEIGHT; y++) {
      if (shares[y]! >= TOP_EDGE_SHARE && detail(p, y - 8, y) < BLURRED_DETAIL) {
        top = y;
        break;
      }
    }
    // a photo cut off at the top of the screenshot, with no text above it
    if (top < 0 && !prev && bottom >= p.width * MIN_EDGE_HEIGHT) top = 0;
    if (top < 0 || bottom - top < p.width * MIN_HEIGHT) {
      trace?.({ search: 'anchor', verdict: top < 0 ? 'no-top-edge' : 'small', y0: top, y1: bottom, line: line.text });
      return;
    }
    const pattern = patternVerdict(p, 0, top, p.width, bottom);
    trace?.({ search: 'anchor', verdict: pattern.verdict, y0: top, y1: bottom, line: line.text, detail: pattern.detail, colourShare: pattern.colourShare });
    if (pattern.verdict !== 'kept') return;
    out.push({ x: 0, y: top / p.height, w: 1, h: (bottom - top) / p.height, hash: averageHash(p, 0, top, p.width, bottom), aspect: (bottom - top) / p.width, anchor: line.text });
  });
  return out;
}

/** The first text line starting directly below a region (within MAX_ANCHOR_GAP), if any. */
function lineBelow(p: Pixels, rows: TextRows, r: Region): string | undefined {
  const bottom = (r.y + r.h) * p.height;
  const next = rows.find((t) => t.top >= bottom - 2);
  return next && next.words && next.top - bottom <= p.width * MAX_ANCHOR_GAP ? next.text : undefined;
}

const overlap = (a: Region, b: Region) => Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Photos on one screenshot, top to bottom. With the OCR lines of the screenshot (positions as
 * fractions) photos are also found by the text below them and carry that line as `anchor`.
 * `trace` receives every candidate with the rule that dropped it (or `kept`).
 */
export function findPhotoRegions(p: Pixels, lines?: readonly TextBox[], trace?: PhotoTrace): PhotoRegion[] {
  if (p.width < CELL * 8 || p.height < CELL * 8) return [];
  const rows = textRows(p, lines);
  const anchored = rows ? anchoredPhotos(p, rows, trace) : [];
  const flat = flatBackgroundRegions(p, rows, trace)
    .filter((f) => !anchored.some((a) => overlap(a, f) > 0.3 * Math.min(a.h, f.h)))
    .map((f) => {
      const anchor = rows ? lineBelow(p, rows, f) : undefined;
      return anchor ? { ...f, anchor } : f;
    });
  return [...anchored, ...flat].sort((a, b) => a.y - b.y);
}

export interface FoundPhoto extends PhotoRegion {
  /** Index of the screenshot. */
  page: number;
}

/** Average hashes this close (differing bits) may be the same photo. */
const SAME_PHOTO_DISTANCE = 8;

/**
 * Decision 216: two photos with a different text line below them are two photos, however alike they
 * look (two steps of a cream in the same bowl). Lines too short to compare decide nothing.
 */
function differentAnchors(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b || plain(a).length < 8 || plain(b).length < 8) return false;
  return !stepHasLine(a, b) && !stepHasLine(b, a);
}

/** Size of a photo for "the more complete view": pixel aspect when known, else the share of the screenshot height. */
const viewSize = (r: PhotoRegion, other: PhotoRegion) => (r.aspect !== undefined && other.aspect !== undefined ? r.aspect : r.h);

/**
 * Photos on several screenshots in reading order; the same photo seen on two overlapping screenshots
 * counts once. Only the screenshot directly before can show the same photo, and only with the same
 * text line below it (or none known) (decision 216).
 */
export function collectPhotos(pages: PhotoRegion[][]): FoundPhoto[] {
  const out: FoundPhoto[] = [];
  pages.forEach((regions, page) => {
    for (const reg of regions) {
      const dup = out.findIndex(
        (o) => o.page === page - 1 && hashDistance(o.hash, reg.hash) <= SAME_PHOTO_DISTANCE && !differentAnchors(o.anchor, reg.anchor),
      );
      if (dup < 0) out.push({ ...reg, page });
      // keep the more complete view of the same photo
      else if (viewSize(reg, out[dup]!) > viewSize(out[dup]!, reg) * 1.05) {
        const anchor = reg.anchor ?? out[dup]!.anchor;
        out[dup] = { ...reg, page, ...(anchor ? { anchor } : {}) };
      }
    }
  });
  return out;
}

/** Folded text without punctuation, for comparing a line with a step. */
function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function bigramSet(s: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}

/** Does `step` start with (or contain) the OCR line `line`? Tolerates a few misread characters. */
export function stepHasLine(step: string, line: string): boolean {
  const a = plain(line);
  const b = plain(step);
  if (a.length < 8 || !b) return false;
  if (b.includes(a)) return true;
  // the beginning of the step, as long as the line, compared on character pairs (Dice)
  const head = b.slice(0, a.length + 4);
  const A = bigramSet(a);
  const B = bigramSet(head);
  const rest = [...B];
  let common = 0;
  for (const g of A) {
    const k = rest.indexOf(g);
    if (k >= 0) {
      common++;
      rest.splice(k, 1);
    }
  }
  return (2 * common) / (A.length + B.length) >= 0.8;
}

/**
 * Decision 189: photos with an anchor (the text line below them) go to the step that contains
 * that line; a step gets at most one photo. When any photo has an anchor, photos without a
 * matching step get none (decision 193: no photo is better than a wrong one). Without anchors
 * the old rule applies (`assignPhotosToSteps`, by order when the numbers fit).
 */
export function assignPhotos(photos: readonly { anchor?: string }[], steps: readonly string[]): (number | undefined)[] {
  if (!photos.some((p) => p.anchor)) return assignPhotosToSteps(photos.length, steps.length);
  const taken = new Set<number>();
  return photos.map((p) => {
    if (!p.anchor) return undefined;
    const matches = steps.flatMap((s, i) => (stepHasLine(s, p.anchor!) ? [i] : []));
    // a line found in two steps is no clear anchor
    if (matches.length !== 1 || taken.has(matches[0]!)) return undefined;
    taken.add(matches[0]!);
    return matches[0];
  });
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
