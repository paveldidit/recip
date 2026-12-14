import { describe, expect, it } from 'vitest';
import { classifyLines, type ClassifiedLine } from '../../../services/import-lib/classify-lines';
import { forLink, linkAssignment, updateForced } from './link-form';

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

describe('linkAssignment', () => {
  // invented: the link has two steps, the screenshot starts with the second one
  const link = ['Den Ofen auf 200 °C vorheizen.', 'Die Süßkartoffel schälen und in Würfel schneiden.'];
  const lines: ClassifiedLine[] = [
    { text: '250 g Süßkartoffel', kind: 'ignore' },
    { text: '2. Die Susskartoffel schalen und', kind: 'step' },
    { text: 'in Wurfel schneiden.', kind: 'step' },
    { text: '3. Die Zwiebel in Ringe schneiden.', kind: 'step' },
  ];

  it('marks the lines of a repeated step as in the link', () => {
    const r = linkAssignment(link, lines);
    expect([...r.inLink]).toEqual([1, 2]);
    expect(r.forceAppend).toEqual([]);
    expect(r.merge.steps).toEqual([...link, 'Die Zwiebel in Ringe schneiden.']);
  });

  it('appends the step anyway once one of its lines is set to "Zubereitung"', () => {
    const before = linkAssignment(link, lines);
    const forced = updateForced(new Set(), 2, 'step', before.inLink);
    expect([...forced]).toEqual([2]);
    const r = linkAssignment(link, lines, forced);
    expect(r.inLink.size).toBe(0);
    expect(r.forceAppend).toEqual([0]);
    expect(r.merge.steps).toEqual([...link, 'Die Susskartoffel schalen und in Wurfel schneiden.', 'Die Zwiebel in Ringe schneiden.']);
    // "Ignorieren" takes the line out again, "Zubereitung" on a line not in the link changes nothing
    expect([...updateForced(forced, 2, 'ignore', r.inLink)]).toEqual([]);
    expect([...updateForced(new Set(), 3, 'step', before.inLink)]).toEqual([]);
  });
});
