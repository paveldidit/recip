import { describe, expect, it } from 'vitest';
import { assembleRecipe, classifyLines, type ClassifiedLine } from './classify-lines';
import { lineBlockStarts, type PositionedLine } from './line-blocks';
import { mergeOcrPageLines } from './ocr-merge';
import { mergeLinkAndScreenshotSteps } from '@recip/shared';

// Invented step text that wraps over four lines: two sentences of one step.
const TEXT = ['Den Teig rühren, dann', 'die Butter zugeben.', 'Kurz ruhen lassen, bis er', 'glatt ist.'];
const step = (text: string, blockStart?: boolean): ClassifiedLine => ({ text, kind: 'step', ...(blockStart !== undefined ? { blockStart } : {}) });

describe('assembleRecipe with block starts (decision 214)', () => {
  it('keeps the sentences of one text block in one step', () => {
    const lines = TEXT.map((t, i) => step(t, i === 0));
    expect(assembleRecipe(lines).steps).toEqual(['Den Teig rühren, dann die Butter zugeben. Kurz ruhen lassen, bis er glatt ist.']);
  });

  it('starts a new step at a block start', () => {
    const lines = TEXT.map((t, i) => step(t, i === 0 || i === 2));
    expect(assembleRecipe(lines).steps).toEqual(['Den Teig rühren, dann die Butter zugeben.', 'Kurz ruhen lassen, bis er glatt ist.']);
  });

  it('starts a new step after a line that is no step, and at a step number', () => {
    const withBar: ClassifiedLine[] = [step(TEXT[0]!, true), step(TEXT[1]!, false), { text: '200 g Butter', kind: 'ignore', blockStart: false }, step(TEXT[2]!, false), step(TEXT[3]!, false)];
    expect(assembleRecipe(withBar).steps).toHaveLength(2);
    const numbered = [step(TEXT[0]!, true), step(TEXT[1]!, false), step(`2. ${TEXT[2]!}`, false), step(TEXT[3]!, false)];
    expect(assembleRecipe(numbered).steps).toEqual(['Den Teig rühren, dann die Butter zugeben.', 'Kurz ruhen lassen, bis er glatt ist.']);
  });

  it('without positions a sentence end starts a new step, as before', () => {
    expect(assembleRecipe(TEXT.map((t) => step(t))).steps).toEqual(['Den Teig rühren, dann die Butter zugeben.', 'Kurz ruhen lassen, bis er glatt ist.']);
    // an ignored line inside an open sentence does not split it
    const lines: ClassifiedLine[] = [step(TEXT[0]!), { text: 'xx', kind: 'ignore' }, step(TEXT[1]!)];
    expect(assembleRecipe(lines).steps).toEqual(['Den Teig rühren, dann die Butter zugeben.']);
  });
});

describe('classifyLines with block starts', () => {
  it('keeps the block start of each line and passes it on from a skipped empty line', () => {
    const c = classifyLines([
      { text: 'Zubereitung', blockStart: true },
      { text: TEXT[0]!, blockStart: true },
      { text: TEXT[1]!, blockStart: false },
      { text: ' ', blockStart: true },
      { text: TEXT[2]!, blockStart: false },
      { text: TEXT[3]!, blockStart: false },
    ]);
    expect(c.lines.map((l) => [l.kind, l.blockStart])).toEqual([
      ['ignore', true],
      ['step', true],
      ['step', false],
      ['step', true],
      ['step', false],
    ]);
    expect(assembleRecipe(c.lines).steps).toHaveLength(2);
  });

  it('leaves the field out for plain text lines', () => {
    expect(classifyLines(['Zubereitung', TEXT[0]!]).lines.every((l) => !('blockStart' in l))).toBe(true);
  });
});

/** A screenshot with lines at the given tops (fractions of the height), each 0.02 high. */
const page = (lines: [string, number][]): PositionedLine[] => lines.map(([text, y]) => ({ text, box: { x: 0.05, y, w: 0.9, h: 0.02 } }));

describe('lineBlockStarts', () => {
  it('starts a block where the space above a line is clearly larger than between the lines of a paragraph', () => {
    const pages = [
      page([
        [TEXT[0]!, 0.1],
        [TEXT[1]!, 0.13], // 0.01 space: same paragraph
        [TEXT[2]!, 0.2], // 0.05 space = 2.5 line heights
        [TEXT[3]!, 0.23],
      ]),
    ];
    const merged = mergeOcrPageLines(pages.map((p) => p.map((l) => l.text)));
    expect(lineBlockStarts(merged, pages)).toEqual([false, false, true, false]);
  });

  it('starts a block at a photo between two lines', () => {
    const pages = [
      page([
        [TEXT[0]!, 0.1],
        [TEXT[1]!, 0.13],
      ]),
    ];
    const merged = mergeOcrPageLines(pages.map((p) => p.map((l) => l.text)));
    expect(lineBlockStarts(merged, pages, [{ page: 0, region: { x: 0, y: 0.12, w: 1, h: 0.01 } }])).toEqual([false, true]);
    expect(lineBlockStarts(merged, pages, [{ page: 1, region: { x: 0, y: 0.12, w: 1, h: 0.01 } }])).toEqual([false, false]);
  });

  it('uses the line above on the same screenshot, also when the merge dropped it as overlap', () => {
    const pages = [
      page([
        ['Den Ofen auf 200 Grad vorheizen und das Blech vorbereiten.', 0.7],
        [TEXT[0]!, 0.8],
      ]),
      page([
        [TEXT[0]!, 0.1], // repeated, dropped by the merge
        [TEXT[1]!, 0.13],
        [TEXT[2]!, 0.4],
      ]),
    ];
    const merged = mergeOcrPageLines(pages.map((p) => p.map((l) => l.text)));
    expect(merged.map((l) => [l.page, l.index])).toEqual([
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ]);
    expect(lineBlockStarts(merged, pages)).toEqual([false, true, false, true]);
  });

  it('starts a block at a new screenshot that does not overlap the previous one', () => {
    const pages = [page([[TEXT[0]!, 0.8]]), page([[TEXT[1]!, 0.1]])];
    const merged = mergeOcrPageLines(pages.map((p) => p.map((l) => l.text)));
    expect(lineBlockStarts(merged, pages)).toEqual([false, true]);
  });

  it('knows nothing without positions', () => {
    const pages = [TEXT.map((text) => ({ text }))];
    expect(lineBlockStarts(mergeOcrPageLines([TEXT]), pages)).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('link + screenshots in the KptnCook layout (decision 219)', () => {
  // Two long screenshots without overlap, all text invented: a photo above every step, below the
  // step text the labels of the ingredient pictures. The link delivered the first two steps.
  const pages = [
    page([
      ['Alles parat?', 0.02],
      ['Die Äpfel schälen und in kleine', 0.3],
      ['Würfel schneiden.', 0.325],
      ['2 Äpfel', 0.4],
      ['Den Backofen auf 180 Grad vorheizen.', 0.62],
      ['Mehl, Zucker und Butter zu Streuseln', 0.9],
      ['verkneten. Die Hälfte in eine Form', 0.925],
      ['drücken.', 0.95],
    ]),
    page([
      ['150 g Mehl', 0.05],
      ['Die Äpfel darauf verteilen und mit Zimt', 0.3],
      ['bestreuen.', 0.325],
      ['Die übrigen Streusel darüber geben und', 0.62],
      ['im Ofen backen, bis sie braun sind.', 0.645],
    ]),
  ];
  const photos = [
    { page: 0, region: { x: 0, y: 0.05, w: 1, h: 0.22 } },
    { page: 0, region: { x: 0, y: 0.43, w: 1, h: 0.17 } },
    { page: 0, region: { x: 0, y: 0.66, w: 1, h: 0.22 } },
    { page: 1, region: { x: 0, y: 0.08, w: 1, h: 0.2 } },
    { page: 1, region: { x: 0, y: 0.36, w: 1, h: 0.24 } },
  ];
  const linkSteps = ['Die Äpfel schälen und in kleine Würfel schneiden.', 'Den Backofen auf 180 Grad vorheizen.'];

  it('gives one step per step block and appends only the steps the link does not have', () => {
    const merged = mergeOcrPageLines(pages.map((p) => p.map((l) => l.text)));
    const starts = lineBlockStarts(merged, pages, photos);
    const classified = classifyLines(merged.map((l, k) => ({ text: l.text, blockStart: starts[k]! }))).lines;
    // as the link import does: everything but steps is ignored
    const lines = classified.map((l): ClassifiedLine => (l.kind === 'step' ? l : { text: l.text, kind: 'ignore' }));
    const shotSteps = assembleRecipe(lines).steps;
    expect(shotSteps.slice(-3)).toEqual([
      'Mehl, Zucker und Butter zu Streuseln verkneten. Die Hälfte in eine Form drücken.',
      'Die Äpfel darauf verteilen und mit Zimt bestreuen.',
      'Die übrigen Streusel darüber geben und im Ofen backen, bis sie braun sind.',
    ]);
    const merge = mergeLinkAndScreenshotSteps(linkSteps, shotSteps);
    expect(merge.steps).toHaveLength(5);
    expect(merge.appended).toBe(3);
  });
});
