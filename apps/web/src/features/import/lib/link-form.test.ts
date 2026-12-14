import { describe, expect, it } from 'vitest';
import { classifyLines, type ClassifiedLine } from '../../../services/import-lib/classify-lines';
import { forLink } from './link-form';

const kinds = (lines: ClassifiedLine[]) => lines.map((l) => l.kind);

describe('forLink', () => {
  it('ignores title and ingredient lines before the steps', () => {
    const lines: ClassifiedLine[] = [
      { text: 'Erfundene Ofenbowl', kind: 'title', textUncertain: true },
      { text: '250 g Süßkartoffel', kind: 'ingredient', uncertain: true },
      { text: 'Den Ofen auf 200 °C vorheizen.', kind: 'step' },
    ];
    expect(forLink(lines)).toEqual([
      { text: 'Erfundene Ofenbowl', kind: 'ignore' },
      { text: '250 g Süßkartoffel', kind: 'ignore' },
      { text: 'Den Ofen auf 200 °C vorheizen.', kind: 'step' },
    ]);
  });

  it('keeps a "title" after the transition as a step (decision 220)', () => {
    const lines: ClassifiedLine[] = [
      { text: 'Alles parat?', kind: 'ignore' },
      { text: 'Den Ofen auf 200 °C vorheizen', kind: 'title' },
      { text: '1 Zwiebel', kind: 'ingredient' },
    ];
    expect(kinds(forLink(lines))).toEqual(['ignore', 'step', 'ignore']);
  });

  it('keeps the first step after "Alles parat?" from a screenshot', () => {
    const lines = forLink(classifyLines(['Alles parat?', 'Den Ofen auf 200 °C vorheizen.', 'Die Kartoffeln schälen und', 'in Würfel schneiden.']).lines);
    expect(kinds(lines)).toEqual(['ignore', 'step', 'step', 'step']);
  });
});
