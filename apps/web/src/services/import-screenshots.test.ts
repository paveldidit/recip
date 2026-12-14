import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const findScreenshotPhotos = vi.fn();
vi.mock('./screenshot-photos', () => ({
  findScreenshotPhotos: (...args: unknown[]) => findScreenshotPhotos(...args),
}));

import { assembleRecipe, ingredientLines, recognizeScreenshots, recognizeScreenshotsWithPhotos } from './import';
import { setOcrEngine, type OcrProgress } from './ocr';

// Invented recipe text, as the OCR would read it from two screenshots.
const pages = [
  [
    { text: 'Erfundene Linsenpfanne', box: { x: 0.1, y: 0.1, w: 0.8, h: 0.05 } },
    { text: 'Zutaten für 3 Portionen', box: { x: 0.1, y: 0.2, w: 0.6, h: 0.04 } },
    { text: '200 g rote Linsen', box: { x: 0.1, y: 0.3, w: 0.6, h: 0.04 } },
  ],
  [{ text: 'Zubereitung' }, { text: '1. Die Linsen waschen.' }, { text: '2. Alles 10 Minuten kochen.' }],
];

beforeEach(() => {
  findScreenshotPhotos.mockReset();
});

afterEach(() => setOcrEngine(undefined));

describe('recognizeScreenshotsWithPhotos', () => {
  it('reads the lines, the servings and then the photos with the OCR layout (decision 189)', async () => {
    const progress: OcrProgress[] = [];
    setOcrEngine(async (images, onProgress) => {
      onProgress?.({ index: 0, total: images.length, ratio: 0.5, status: 'recognizing text' });
      return pages;
    });
    const photo = { page: 1, region: { x: 0, y: 0, w: 1, h: 0.3 }, blob: new Blob(['p']), anchor: 'Alles 10 Minuten kochen.' };
    findScreenshotPhotos.mockResolvedValue([photo]);
    const blobs = [new Blob(['a']), new Blob(['b'])];

    const r = await recognizeScreenshotsWithPhotos(blobs, (p) => progress.push(p));

    expect(r.kind).toBe('recognized');
    if (r.kind !== 'recognized') return;
    expect(r.servings).toBe(3);
    expect(r.lines.map((l) => [l.kind, l.text])).toEqual(
      (await recognizeScreenshots(blobs)).lines.map((l) => [l.kind, l.text]),
    );
    expect(r.lines.find((l) => l.text === '200 g rote Linsen')?.kind).toBe('ingredient');
    expect(r.photos).toEqual([photo]);
    expect(progress).toHaveLength(1);
    // the photo search gets the screenshots and the line positions (only the first page has some)
    const [passedBlobs, layout] = findScreenshotPhotos.mock.calls[0] as [Blob[], { text: string }[][]];
    expect(passedBlobs).toBe(blobs);
    expect(layout.map((p) => p.map((l) => l.text))).toEqual([['Erfundene Linsenpfanne', 'Zutaten für 3 Portionen', '200 g rote Linsen'], []]);
  });

  it('is "empty" without any line, and then does not look for photos', async () => {
    setOcrEngine(async () => [[], []]);
    expect(await recognizeScreenshotsWithPhotos([new Blob(['a'])])).toEqual({ kind: 'empty' });
    expect(findScreenshotPhotos).not.toHaveBeenCalled();
  });

  it('is "aborted" after a cancel and "failed" when the OCR breaks', async () => {
    const abort = new AbortController();
    setOcrEngine(async (_images, _onProgress, signal) => {
      abort.abort();
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      return pages;
    });
    expect(await recognizeScreenshotsWithPhotos([new Blob(['a'])], undefined, abort.signal)).toEqual({ kind: 'aborted' });

    setOcrEngine(async () => {
      throw new Error('ocr broke');
    });
    expect(await recognizeScreenshotsWithPhotos([new Blob(['a'])])).toEqual({ kind: 'failed' });
    expect(findScreenshotPhotos).not.toHaveBeenCalled();
  });
});

describe('text blocks from line positions (decision 214)', () => {
  // invented step text: one step over two lines, then a second step; 0.01 space between the lines
  const box = (y: number) => ({ x: 0.05, y, w: 0.9, h: 0.02 });
  const stepPage = [
    { text: 'Zubereitung', box: box(0.05) },
    { text: 'Den Teig rühren. Dann', box: box(0.1) },
    { text: 'die Butter zugeben.', box: box(0.13) },
    { text: 'Kurz ruhen lassen.', box: box(0.16) },
  ];

  it('keeps sentences of one block in one step and splits at a photo between two lines', async () => {
    setOcrEngine(async () => [stepPage]);
    const blobs = [new Blob(['a'])];
    expect(assembleRecipe((await recognizeScreenshots(blobs)).lines).steps).toEqual([
      'Den Teig rühren. Dann die Butter zugeben. Kurz ruhen lassen.',
    ]);
    const photo = { page: 0, region: { x: 0, y: 0.15, w: 1, h: 0.01 }, blob: new Blob(['p']) };
    findScreenshotPhotos.mockResolvedValue([photo]);
    const r = await recognizeScreenshotsWithPhotos(blobs);
    if (r.kind !== 'recognized') throw new Error(r.kind);
    expect(assembleRecipe(r.lines).steps).toEqual(['Den Teig rühren. Dann die Butter zugeben.', 'Kurz ruhen lassen.']);
  });

  it('uses the sentence ends when the OCR gives no positions', async () => {
    setOcrEngine(async () => [stepPage.map((l) => l.text)]);
    // a line that ends a sentence ends the step
    expect(assembleRecipe((await recognizeScreenshots([new Blob(['a'])])).lines).steps).toEqual([
      'Den Teig rühren. Dann die Butter zugeben.',
      'Kurz ruhen lassen.',
    ]);
  });
});

describe('recognizeScreenshots', () => {
  it('keeps the first merged line as title fallback', async () => {
    setOcrEngine(async () => [['Zubereitung', '1. Kochen.']]);
    expect((await recognizeScreenshots([new Blob(['a'])])).firstLine).toBe('Zubereitung');
  });
});

describe('ingredientLines', () => {
  it('marks the guessed amounts ("Menge geraten") and leaves the other lines plain', () => {
    expect(ingredientLines(['½ TL Salz', '1 Zwiebel'], ['½ TL Salz'])).toEqual([{ text: '½ TL Salz', amountUncertain: true }, { text: '1 Zwiebel' }]);
  });
});
