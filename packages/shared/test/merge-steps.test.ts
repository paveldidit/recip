import { describe, expect, it } from 'vitest';
import { isRepeatedStep, mergeLinkAndScreenshotSteps, normalizeStepText, stripStepNumber } from '../src/domain/import/merge-steps';

// Invented example steps (no third-party recipe texts).
const link = [
  'Den Backofen auf 200 °C Umluft vorheizen.',
  'Die Kartoffeln schälen und in kleine Würfel schneiden.',
  'Die Würfel mit Öl und Salz mischen und auf einem Blech 20 Minuten backen.',
];

describe('normalizeStepText', () => {
  it('drops step numbers, case, punctuation and folds umlauts', () => {
    expect(normalizeStepText('3. Die Würfel BACKEN!')).toBe('die wuerfel backen');
    expect(normalizeStepText('Schritt 2: Öl erhitzen')).toBe('oel erhitzen');
    expect(normalizeStepText('Step 4 of 6 Stir well')).toBe('stir well');
  });

  it('keeps amounts that only look like a number at the start', () => {
    expect(normalizeStepText('200 g Mehl sieben')).toBe('200 g mehl sieben');
  });
});

describe('stripStepNumber', () => {
  it('removes step numbers but not amounts', () => {
    expect(stripStepNumber('3. Öl erhitzen.')).toBe('Öl erhitzen.');
    expect(stripStepNumber('Schritt 4: Servieren.')).toBe('Servieren.');
    expect(stripStepNumber('2 Eier verquirlen.')).toBe('2 Eier verquirlen.');
    expect(stripStepNumber('200 g Mehl sieben.')).toBe('200 g Mehl sieben.');
  });
});

describe('isRepeatedStep', () => {
  it('accepts OCR errors in a repeated step', () => {
    expect(isRepeatedStep('Die Wurfel mit 0l und SaIz mischen und auf einem BIech 20 Minuten backen', link[2]!)).toBe(true);
  });

  it('accepts a piece of the step cut off by the screenshot edge', () => {
    expect(isRepeatedStep('auf einem Blech 20 Minuten backen.', link[2]!)).toBe(true);
  });

  it('does not take a different step for a repeat', () => {
    expect(isRepeatedStep('Die Würfel aus dem Ofen nehmen und mit Kräutern bestreuen.', link[2]!)).toBe(false);
    expect(isRepeatedStep('Die Kartoffeln abgießen.', link[1]!)).toBe(false);
  });

  it('does not take a longer screenshot step that holds the link step plus more for a repeat', () => {
    const joined = `${link[2]} Danach die Würfel mit Kräutern bestreuen und mit dem Dip servieren.`;
    expect(isRepeatedStep(joined, link[2]!)).toBe(false);
  });
});

describe('mergeLinkAndScreenshotSteps', () => {
  it('skips the repeated step at the transition and appends the rest in order', () => {
    const shots = [
      '3. Die Würfel mit Öl und Salz mischen und auf einem Blech 20 Minuten backen.',
      '4. Für den Dip Joghurt mit Zitrone und Salz verrühren.',
      '5. Die Würfel mit dem Dip servieren.',
    ];
    const r = mergeLinkAndScreenshotSteps(link, shots);
    expect(r.steps).toEqual([...link, 'Für den Dip Joghurt mit Zitrone und Salz verrühren.', 'Die Würfel mit dem Dip servieren.']);
    expect(r.linkCount).toBe(3);
    expect(r.appended).toBe(2);
    expect(r.shotIndex).toEqual([undefined, 3, 4]);
    expect(r.repeatOf).toEqual([2, undefined, undefined]);
  });

  it('skips a repeated step with OCR errors and one that is only a cut-off piece', () => {
    const shots = [
      'auf einem Blech 20 Minuten backen.',
      'Die Kartoffeln schalen und in kIeine Wurfel schneiden',
      'Joghurt mit Zitrone verrühren und zu den Würfeln reichen.',
    ];
    const r = mergeLinkAndScreenshotSteps(link, shots);
    expect(r.steps).toEqual([...link, shots[2]]);
    expect(r.repeatOf).toEqual([2, 1, undefined]);
  });

  it('does not append a step twice when two screenshots overlap', () => {
    const r = mergeLinkAndScreenshotSteps(link, ['Joghurt mit Zitrone verrühren.', 'Joghurt mit Zitrone verruhren', 'Servieren.']);
    expect(r.steps).toEqual([...link, 'Joghurt mit Zitrone verrühren.', 'Servieren.']);
    expect(r.repeatOf).toEqual([undefined, 3, undefined]);
  });

  it('leaves the link steps alone when the screenshots bring no steps', () => {
    for (const shots of [[], ['', '   ', '–']]) {
      const r = mergeLinkAndScreenshotSteps(link, shots);
      expect(r.steps).toEqual(link);
      expect(r.appended).toBe(0);
      expect(r.shotIndex.every((x) => x === undefined)).toBe(true);
    }
  });

  it('keeps link steps unchanged, also empty ones (step photo indexes point at them)', () => {
    const r = mergeLinkAndScreenshotSteps(['A vorbereiten und alles abwiegen.', ''], ['Alles zusammen kochen.']);
    expect(r.steps).toEqual(['A vorbereiten und alles abwiegen.', '', 'Alles zusammen kochen.']);
    expect(r.shotIndex).toEqual([2]);
  });

  it('appends a forced step although it repeats a link step (decision 218)', () => {
    const shots = ['3. Die Würfel mit Öl und Salz mischen und auf einem Blech 20 Minuten backen.', '4. Die Würfel mit dem Dip servieren.'];
    const r = mergeLinkAndScreenshotSteps(link, shots, { forceAppend: [0] });
    expect(r.steps).toEqual([...link, 'Die Würfel mit Öl und Salz mischen und auf einem Blech 20 Minuten backen.', 'Die Würfel mit dem Dip servieren.']);
    expect(r.appended).toBe(2);
    expect(r.shotIndex).toEqual([3, 4]);
    expect(r.repeatOf).toEqual([undefined, undefined]);
    // a later repeat of the forced step is still skipped, empty steps stay skipped
    const again = mergeLinkAndScreenshotSteps(link, [shots[0]!, shots[0]!, ''], { forceAppend: [0, 2] });
    expect(again.appended).toBe(1);
    expect(again.repeatOf).toEqual([undefined, 2, undefined]);
  });

  it('works without link steps', () => {
    const r = mergeLinkAndScreenshotSteps([], ['Alles zusammen kochen.']);
    expect(r.steps).toEqual(['Alles zusammen kochen.']);
    expect(r.appended).toBe(1);
  });
});
