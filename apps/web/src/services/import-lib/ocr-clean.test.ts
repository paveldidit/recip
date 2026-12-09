import { describe, expect, it } from 'vitest';
import { assembleRecipe, classifyLines } from './classify-lines';
import { keepOcrLine, repairOcrFractions, repairOcrUmlauts, wordRatio } from './ocr-clean';
import { mergeOcrPages } from './ocr-merge';

describe('keepOcrLine', () => {
  it('drops letter salad from photos but keeps unsure real text', () => {
    expect(keepOcrLine('A gi SS 2 Er iT oy Bo o a', 32)).toBe(false);
    expect(keepOcrLine('ZZ SS Wall ik ges', 18)).toBe(false);
    expect(keepOcrLine('= 0 aaa', 34)).toBe(false);
    expect(keepOcrLine('Ofen-Gemüse-Pfanne', 0)).toBe(true);
    expect(keepOcrLine('2 EL Salz Pfeffer', 51)).toBe(true);
    expect(keepOcrLine('Zwiebel schälen und fein würfeln.', 93)).toBe(true);
    expect(keepOcrLine('200g', 85)).toBe(true);
  });

  it('measures the share of real words', () => {
    expect(wordRatio('BEE TE ZZ')).toBe(0);
    expect(wordRatio('Feta zerbröseln')).toBe(1);
  });
});

describe('repairOcrFractions', () => {
  it('turns broken small fractions into ½ and marks them', () => {
    expect(repairOcrFractions('1/, Gurke')).toEqual({ text: '½ Gurke', uncertain: true });
    expect(repairOcrFractions('/, TL Kreuzkümmel')).toEqual({ text: '½ TL Kreuzkümmel', uncertain: true });
    expect(repairOcrFractions('17/2 Paprika')).toEqual({ text: '1 ½ Paprika', uncertain: true });
    expect(repairOcrFractions('11/; Zucchini')).toEqual({ text: '1 ½ Zucchini', uncertain: true });
    // shapes seen when OCR-ing small fractions in a self-made test image
    expect(repairOcrFractions('Y, Zitrone')).toEqual({ text: '½ Zitrone', uncertain: true });
    expect(repairOcrFractions('v, TL Chiliflocken')).toEqual({ text: '½ TL Chiliflocken', uncertain: true });
    expect(repairOcrFractions('1%; Möhren')).toEqual({ text: '1 ½ Möhren', uncertain: true });
    expect(repairOcrFractions('Yoghurt 150 g')).toEqual({ text: 'Yoghurt 150 g' });
    expect(repairOcrFractions('v. a. frisch')).toEqual({ text: 'v. a. frisch' });
  });

  it('reads small fractions written with superscript/subscript digits or a fraction slash', () => {
    expect(repairOcrFractions('¹/₄ Zitrone')).toEqual({ text: '¼ Zitrone' });
    expect(repairOcrFractions('1¹/₃ Süßkartoffeln')).toEqual({ text: '1 ⅓ Süßkartoffeln' });
    expect(repairOcrFractions('¹⁄₂ TL Salz')).toEqual({ text: '½ TL Salz' });
    expect(repairOcrFractions('1⁄4 TL Chiliflocken')).toEqual({ text: '¼ TL Chiliflocken' });
    expect(repairOcrFractions('1 1⁄3 Möhren')).toEqual({ text: '1 ⅓ Möhren' });
    expect(repairOcrFractions('³/₈ l Milch')).toEqual({ text: '⅜ l Milch' });
    expect(repairOcrFractions('¹/₇ Kuchen')).toEqual({ text: '1/7 Kuchen' });
  });

  it('leaves regular amounts alone', () => {
    expect(repairOcrFractions('1 1/3 Möhren')).toEqual({ text: '1 1/3 Möhren' });
    expect(repairOcrFractions('1/2 TL Salz')).toEqual({ text: '1/2 TL Salz' });
    expect(repairOcrFractions('1 1/2 cups flour')).toEqual({ text: '1 1/2 cups flour' });
    expect(repairOcrFractions('150 g Feta')).toEqual({ text: '150 g Feta' });
  });
});

it('repairs "ii" read instead of "ü", but not in loan words', () => {
  expect(repairOcrUmlauts('in Stiicke schneiden')).toBe('in Stücke schneiden');
  expect(repairOcrUmlauts('Shiitake anbraten')).toBe('Shiitake anbraten');
});

/** Invented OCR output in the style of a step-by-step recipe app (photos, labels per step). */
const APP_PAGES = [
  ['09:41 A 5G', 'Ofengemüse', 'mit Feta', 'Schnell und bunt!', '1.200+ mal gekocht', 'Schritte ansehen Gespeichert'],
  ['1/, Gurke', '2 Paprika', '17/2 Zucchini', '150g Feta', '3 EL Olivenöl', 'Salz', 'Alles parat?', 'Ofen auf 200 °C vorheizen.', 'Paprika und Zucchini in Stücke', 'schneiden.', '2', 'Paprika', '17,', 'Zucch-', 'ini'],
  ['Paprika und Zucchini in Stücke', 'schneiden.', 'Gemüse mit Olivenöl und Salz', 'mischen und 20 Min. backen.', '3 EL Olivenöl Salz', 'Feta darüber bröseln, Gurke dazu servieren.', '150g', 'Feta', 'Guten Appetit!', 'Als gekocht markieren'],
];

describe('screenshots of a step-by-step recipe app', () => {
  it('keeps the ingredient list once and drops the labels next to the steps', () => {
    const c = classifyLines(mergeOcrPages(APP_PAGES));
    const r = assembleRecipe(c.lines);
    expect(r.title).toBe('Ofengemüse mit Feta');
    expect(r.ingredients).toEqual(['½ Gurke', '2 Paprika', '1 ½ Zucchini', '150g Feta', '3 EL Olivenöl', 'Salz']);
    expect(r.steps).toEqual([
      'Ofen auf 200 °C vorheizen.',
      'Paprika und Zucchini in Stücke schneiden.',
      'Gemüse mit Olivenöl und Salz mischen und 20 Min. backen.',
      'Feta darüber bröseln, Gurke dazu servieren.',
    ]);
    expect(c.lines.filter((l) => l.uncertain).map((l) => l.text)).toEqual(['½ Gurke', '1 ½ Zucchini']);
  });
});
