import { describe, expect, it } from 'vitest';
import {
  draftStepIndexes,
  importedStepImages,
  moveStepImages,
  realignSteps,
  recipeImageNames,
  resolveStepImages,
  stepKey,
  withStepKeys,
  type StepImage,
} from '../src';

const steps = [
  'Zwiebeln würfeln.',
  'Zwiebeln in Öl glasig dünsten.',
  'Linsen und Brühe zugeben.',
  '20 Minuten köcheln lassen.',
];
const img = (step: number, name = `r-${step}`): StepImage => ({
  step,
  image: `${name}.webp`,
  imageThumb: `${name}-thumb.webp`,
});

describe('stepKey', () => {
  it('ignores case and whitespace, differs for other texts', () => {
    expect(stepKey('Zwiebeln  würfeln.')).toBe(stepKey(' zwiebeln würfeln. '));
    expect(stepKey('Zwiebeln würfeln.')).not.toBe(stepKey('Zwiebeln hacken.'));
  });
});

describe('realignSteps', () => {
  it('keeps unchanged steps in place', () => {
    expect(realignSteps(steps, steps)).toEqual([0, 1, 2, 3]);
  });
  it('follows a moved step', () => {
    const next = [steps[1]!, steps[0]!, steps[2]!, steps[3]!];
    expect(realignSteps(steps, next)).toEqual([1, 0, 2, 3]);
  });
  it('shifts steps after an inserted step', () => {
    const next = [steps[0]!, 'Knoblauch hacken.', ...steps.slice(1)];
    expect(realignSteps(steps, next)).toEqual([0, 2, 3, 4]);
  });
  it('drops a deleted step and shifts the rest', () => {
    const next = [steps[0]!, steps[2]!, steps[3]!];
    expect(realignSteps(steps, next)).toEqual([0, undefined, 1, 2]);
  });
  it('keeps a step that was edited in place', () => {
    const next = [steps[0]!, 'Zwiebeln in Olivenöl glasig dünsten.', steps[2]!, steps[3]!];
    expect(realignSteps(steps, next)).toEqual([0, 1, 2, 3]);
  });
  it('follows the more similar half when a step is split', () => {
    const next = [
      steps[0]!,
      'Öl erhitzen.',
      'Zwiebeln darin glasig dünsten.',
      steps[2]!,
      steps[3]!,
    ];
    expect(realignSteps(steps, next)).toEqual([0, 2, 3, 4]);
  });
  it('loses a step that was rewritten completely while others were inserted', () => {
    const next = [steps[0]!, 'Ofen vorheizen.', 'Blech einfetten.', steps[2]!, steps[3]!];
    expect(realignSteps(steps, next)).toEqual([0, undefined, 3, 4]);
  });
  it('handles empty lists', () => {
    expect(realignSteps([], steps)).toEqual([]);
    expect(realignSteps(steps, [])).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('moveStepImages', () => {
  it('moves photos with their steps and reports orphans', () => {
    const next = [steps[2]!, steps[0]!, steps[3]!];
    const r = moveStepImages([img(0), img(1), img(2)], steps, next);
    expect(r.kept.map((s) => [s.step, s.image])).toEqual([
      [0, 'r-2.webp'],
      [1, 'r-0.webp'],
    ]);
    expect(r.orphaned.map((s) => s.image)).toEqual(['r-1.webp']);
  });
  it('keeps unknown fields of a photo', () => {
    const extra = { ...img(0), future: 'x' } as StepImage & { future: string };
    expect(moveStepImages([extra], steps, ['Neu.', ...steps]).kept[0]).toMatchObject({
      step: 1,
      future: 'x',
    });
  });
});

describe('resolveStepImages', () => {
  it('returns one slot per step', () => {
    expect(resolveStepImages(steps, undefined)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    const r = resolveStepImages(steps, withStepKeys([img(1), img(3)], steps));
    expect(r.map((s) => s?.image)).toEqual([undefined, 'r-1.webp', undefined, 'r-3.webp']);
  });
  it('finds the step by key when an older app reordered the steps', () => {
    const stored = withStepKeys([img(0)], steps);
    const reordered = [steps[1]!, steps[2]!, steps[0]!, steps[3]!];
    expect(resolveStepImages(reordered, stored).map((s) => s?.image)).toEqual([
      undefined,
      undefined,
      'r-0.webp',
      undefined,
    ]);
  });
  it('stays at its index when the text was edited elsewhere, drops photos past the end', () => {
    const stored = withStepKeys([img(1), img(3)], steps);
    const edited = [steps[0]!, 'Zwiebeln in Butter dünsten.', steps[2]!];
    expect(resolveStepImages(edited, stored).map((s) => s?.image)).toEqual([
      undefined,
      'r-1.webp',
      undefined,
    ]);
  });
  it('ignores broken entries and a second photo for the same step', () => {
    const list = [
      img(0, 'a'),
      img(0, 'b'),
      { step: -1, image: 'x', imageThumb: 'y' },
      { step: 1, image: '', imageThumb: '' },
    ];
    expect(resolveStepImages(steps, list).map((s) => s?.image)).toEqual([
      'a.webp',
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('withStepKeys / recipeImageNames', () => {
  it('sorts, de-duplicates and keys the photos', () => {
    const r = withStepKeys([img(2), img(0), img(2, 'dup'), img(9)], steps);
    expect(r.map((s) => s.step)).toEqual([0, 2]);
    expect(r[1]!.key).toBe(stepKey(steps[2]!));
  });
  it('lists cover and step photo files once', () => {
    expect(
      recipeImageNames({
        image: 'c.webp',
        imageThumb: 'c-thumb.webp',
        stepImages: [img(0), img(1)],
      }),
    ).toEqual([
      'c.webp',
      'c-thumb.webp',
      'r-0.webp',
      'r-0-thumb.webp',
      'r-1.webp',
      'r-1-thumb.webp',
    ]);
    expect(recipeImageNames({})).toEqual([]);
  });
});

describe('importedStepImages', () => {
  it('maps to draft indexes and filters invalid entries', () => {
    const imported = {
      steps: ['Eins.', '  ', 'Zwei.', 'Drei.', 'Vier.'],
      imageUrl: 'https://img.example.org/cover.jpg',
      stepImages: [
        { step: 0, url: 'https://img.example.org/1.jpg' },
        { step: 1, url: 'https://img.example.org/empty-step.jpg' },
        { step: 2, url: 'https://img.example.org/cover.jpg' },
        { step: 3, url: 'javascript:alert(1)' },
        { step: 4, url: 'https://img.example.org/1.jpg' },
        { step: 0, url: 'https://img.example.org/second.jpg' },
        { step: 9, url: 'https://img.example.org/9.jpg' },
        { step: 4, url: 'https://img.example.org/4.jpg' },
      ],
    };
    expect(draftStepIndexes(imported.steps)).toEqual([0, undefined, 1, 2, 3]);
    expect(importedStepImages(imported)).toEqual([
      { step: 0, url: 'https://img.example.org/1.jpg' },
      { step: 3, url: 'https://img.example.org/4.jpg' },
    ]);
  });
  it('returns nothing without step photos', () => {
    expect(importedStepImages({ steps: ['a'] })).toEqual([]);
  });
});
