import { describe, expect, it } from 'vitest';
import { assembleRecipe, classifyLines } from './classify-lines';
import { keepOcrLine, repairOcrCharacters, repairOcrFractions, repairOcrLine, repairOcrUmlauts, wordRatio } from './ocr-clean';
import { mergeOcrPages } from './ocr-merge';

describe('keepOcrLine', () => {
  it('drops letter salad from photos but keeps unsure real text', () => {
    expect(keepOcrLine('A gi SS 2 Er iT oy Bo o a', 32)).toBe(false);
    expect(keepOcrLine('ZZ SS Wall ik ges', 18)).toBe(false);
    expect(keepOcrLine('= 0 aaa', 34)).toBe(false);
    // very unsure: only nearly real words count (decision 192)
    expect(keepOcrLine('Ka = 7B Wole tusei fin? or', 19)).toBe(false);
    expect(keepOcrLine('Mit Salz abschmecken.', 25)).toBe(true);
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

/**
 * Typical OCR errors on screenshots of a step-by-step recipe app (KptnCook and similar). The texts
 * are invented; each line shows one error class as Tesseract produces it.
 */
describe('OCR error classes', () => {
  it('edge marks, check boxes and letters read as digits', () => {
    expect(repairOcrLine('| 200 g Mehl |').text).toBe('200 g Mehl');
    expect(repairOcrLine('O 2 Eier').text).toBe('2 Eier');
    expect(repairOcrLine('l00 g Linsen').text).toBe('100 g Linsen');
    expect(repairOcrLine('I50g Quark').text).toBe('150g Quark');
    expect(repairOcrLine('2O0 ml Milch').text).toBe('200 ml Milch');
    expect(repairOcrLine('I Zwiebel').text).toBe('1 Zwiebel');
    expect(repairOcrLine('l TL Salz').text).toBe('1 TL Salz');
    // must stay
    expect(repairOcrLine('Olivenöl').text).toBe('Olivenöl');
    expect(repairOcrLine('1 l Milch').text).toBe('1 l Milch');
    expect(repairOcrLine('2oz cheese').text).toBe('2oz cheese');
    expect(repairOcrLine('Ingwer').text).toBe('Ingwer');
  });

  it('misread units and ranges', () => {
    expect(repairOcrLine('2 EI Olivenöl').text).toBe('2 EL Olivenöl');
    expect(repairOcrLine('1 Tl Honig').text).toBe('1 TL Honig');
    expect(repairOcrLine('1 T1 Senf').text).toBe('1 TL Senf');
    expect(repairOcrLine('200 q Reis').text).toBe('200 g Reis');
    expect(repairOcrLine('100 rnl Sahne').text).toBe('100 ml Sahne');
    expect(repairOcrLine('2—3 Tomaten').text).toBe('2–3 Tomaten');
    expect(repairOcrLine('2509 Süßkartoffeln')).toEqual({ text: '250 g Süßkartoffeln', uncertain: true });
    expect(repairOcrLine('2019 Ernte').text).toBe('2019 Ernte');
  });

  it('more broken fractions', () => {
    expect(repairOcrLine('Y2 TL Kreuzkümmel')).toEqual({ text: '½ TL Kreuzkümmel', uncertain: true });
    expect(repairOcrLine('V4 Zitrone')).toEqual({ text: '¼ Zitrone', uncertain: true });
    expect(repairOcrLine('3/, Gurke')).toEqual({ text: '¾ Gurke', uncertain: true });
    expect(repairOcrLine('2/; Bund Dill')).toEqual({ text: '⅔ Bund Dill', uncertain: true });
    expect(repairOcrLine('V2-Motor').text).toBe('V2-Motor');
  });

  it('ß read as B and broken degree signs', () => {
    expect(repairOcrCharacters('SüBkartoffeln in groBe Stücke')).toBe('Süßkartoffeln in große Stücke');
    expect(repairOcrCharacters('Wasser heiB machen')).toBe('Wasser heiß machen');
    expect(repairOcrCharacters('BBQ-Soße und Brot')).toBe('BBQ-Soße und Brot');
    expect(repairOcrCharacters('Ofen auf 2000C vorheizen.')).toBe('Ofen auf 200 °C vorheizen.');
    expect(repairOcrCharacters('bei 180 *C backen')).toBe('bei 180 °C backen');
    expect(repairOcrCharacters("bei 180'C backen")).toBe('bei 180 °C backen');
    expect(repairOcrCharacters('bei 220 C Umluft')).toBe('bei 220 °C Umluft');
    expect(repairOcrCharacters('200 Cashewkerne')).toBe('200 Cashewkerne');
  });
});

/** Invented OCR output of three screenshots, with the errors above and a two-column ingredient list. */
const KPTN_STYLE_PAGES = [
  ['09:41 5G', 'SüBkartoffel-Linsen-', 'Bowl', '25 Min', 'Zutaten für 2 Portionen', '- 2 +', '2509 Süßkartoffeln', 'l00 g rote Linsen', 'I Zwiebel |', '2 EI Olivenöl', 'Y2 TL Kreuzkümmel'],
  ['Süßkartoffel-Linsen-Bowl', '3/, Salatgurke', '2 Frühlingszwie-', 'beln', '150 g Feta', '(oder Hirtenkäse)', 'Aus dem Vorrat', '1 EL', '2', 'Honig', 'Knoblauchzehen', 'Salz'],
  ['Süßkartoffel-Linsen-Bowl', 'Utensilien', '1 Backblech', 'Schüssel', 'Schritt 1 von 3', 'Ofen auf 2000C vorheizen.', 'SüBkartoffeln würfeln und 25 Min.', 'backen.', 'Schritt 2 von 3', 'Zutaten in eine Schüssel geben', 'und mischen.', 'Mit Feta servieren.'],
];

describe('screenshots with typical OCR errors', () => {
  it('repairs amounts, pairs split columns and ignores equipment and repeated headers', () => {
    const c = classifyLines(mergeOcrPages(KPTN_STYLE_PAGES));
    const r = assembleRecipe(c.lines);
    expect(c.servings).toBe(2);
    expect(r.title).toBe('Süßkartoffel-Linsen-Bowl');
    expect(r.titleUncertain).toBe(false);
    expect(r.ingredients).toEqual([
      '250 g Süßkartoffeln',
      '100 g rote Linsen',
      '1 Zwiebel',
      '2 EL Olivenöl',
      '½ TL Kreuzkümmel',
      '¾ Salatgurke',
      '2 Frühlingszwiebeln',
      '150 g Feta (oder Hirtenkäse)',
      '1 EL Honig',
      '2 Knoblauchzehen',
      'Salz',
    ]);
    // two amounts for three names ("Salz" has none): the pairing is a guess and marked
    expect(r.uncertainIngredients).toEqual(['250 g Süßkartoffeln', '½ TL Kreuzkümmel', '¾ Salatgurke', '1 EL Honig', '2 Knoblauchzehen']);
    expect(r.steps).toEqual([
      'Ofen auf 200 °C vorheizen.',
      'Süßkartoffeln würfeln und 25 Min. backen.',
      'Zutaten in eine Schüssel geben und mischen.',
      'Mit Feta servieren.',
    ]);
  });

  it('pairs a whole column of amounts with the column of names and marks a guess', () => {
    const same = assembleRecipe(classifyLines(['Zutaten', '200 g', '1', '½ TL', 'Mehl', 'Ei', 'Salz']).lines);
    expect(same.ingredients).toEqual(['200 g Mehl', '1 Ei', '½ TL Salz']);
    expect(same.uncertainIngredients).toEqual([]);
    const fewer = assembleRecipe(classifyLines(['Zutaten', '200 g', '1', 'Mehl', 'Ei', 'Pfeffer']).lines);
    expect(fewer.ingredients).toEqual(['200 g Mehl', '1 Ei', 'Pfeffer']);
    expect(fewer.uncertainIngredients).toEqual(['200 g Mehl', '1 Ei']);
    // amount after the name, nothing to pair it with below
    const nameFirst = assembleRecipe(classifyLines(['Zutaten', 'Salz', 'Mehl', '200 g', 'Zubereitung']).lines);
    expect(nameFirst.ingredients).toEqual(['Salz', '200 g Mehl']);
  });

  it('drops amounts without a name (nutrition values)', () => {
    const c = classifyLines(['Linsensuppe', 'Protein', '20 g', 'Fett', '12 g', 'Zutaten', '200 g rote Linsen']);
    expect(assembleRecipe(c.lines).ingredients).toEqual(['200 g rote Linsen']);
  });
});

describe('clock icon behind a highlighted time (decision 222)', () => {
  it('drops the misread icon after the unit', () => {
    expect(repairOcrCharacters('Zwiebeln zugeben und ca. 2 min® glasig dünsten')).toBe('Zwiebeln zugeben und ca. 2 min glasig dünsten');
    expect(repairOcrCharacters('Bei mittlerer Hitze ca. 8 min © köcheln')).toBe('Bei mittlerer Hitze ca. 8 min köcheln');
    expect(repairOcrCharacters('Im Ofen 20-25 Min. @ backen.')).toBe('Im Ofen 20-25 Min. backen.');
    expect(repairOcrCharacters('ca. 1 Std. ⏱')).toBe('ca. 1 Std.');
  });

  it('leaves other symbols alone', () => {
    expect(repairOcrCharacters('Rezept © Muster')).toBe('Rezept © Muster');
    expect(repairOcrCharacters('© 2 Eier')).toBe('© 2 Eier');
    expect(repairOcrCharacters('5 minütig')).toBe('5 minütig');
  });
});

