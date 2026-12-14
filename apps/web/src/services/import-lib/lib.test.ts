import { describe, expect, it } from 'vitest';
import { mergeOcrPages } from './ocr-merge';
import { assembleRecipe, classifyLines, looksLikeIngredient, normalizeIngredientLine } from './classify-lines';
import { looksGarbled } from './ocr-clean';
import { groupScreenshots, mergeWithPrevious, moveImage, reorder, splitGroup } from './grouping';

describe('mergeOcrPages', () => {
  it('removes overlapping lines between consecutive screenshots', () => {
    const merged = mergeOcrPages([
      ['Titel Gericht', '200 g Nudeln', '1 Zwiebel', '2 Tomaten'],
      ['1 Zwiebel', '2 Tomaten', 'Knoblauch', 'Salz'],
    ]);
    expect(merged).toEqual(['Titel Gericht', '200 g Nudeln', '1 Zwiebel', '2 Tomaten', 'Knoblauch', 'Salz']);
  });

  it('tolerates OCR errors in overlapping lines', () => {
    const merged = mergeOcrPages([
      ['Die Zwiebel fein würfeln und glasig anbraten.', 'Tomaten dazugeben und köcheln lassen.'],
      ['Tomaten dazugeben und kocheln Iassen.', 'Mit Salz abschmecken.'],
    ]);
    expect(merged).toHaveLength(3);
    expect(merged[2]).toBe('Mit Salz abschmecken.');
  });

  it('keeps everything when there is no overlap and handles empty input', () => {
    expect(mergeOcrPages([['a eins zwei'], ['b drei vier']])).toEqual(['a eins zwei', 'b drei vier']);
    expect(mergeOcrPages([])).toEqual([]);
    expect(mergeOcrPages([[], ['x y z einzeln']])).toEqual(['x y z einzeln']);
  });

  it('ignores a single short overlapping line', () => {
    expect(mergeOcrPages([['Salz'], ['Salz', 'Pfeffer']])).toEqual(['Salz', 'Salz', 'Pfeffer']);
  });

  it('skips header noise before the overlap on the next page', () => {
    const merged = mergeOcrPages([
      ['Zutaten', '200 g Nudeln', '1 Zwiebel', '2 Tomaten'],
      ['12:30', '1 Zwiebel', '2 Tomaten', 'Knoblauch'],
    ]);
    expect(merged).toEqual(['Zutaten', '200 g Nudeln', '1 Zwiebel', '2 Tomaten', 'Knoblauch']);
  });

  it('merges three pages', () => {
    const merged = mergeOcrPages([
      ['Erster Schritt hier lang', 'Zweiter Schritt hier lang'],
      ['Zweiter Schritt hier lang', 'Dritter Schritt hier lang'],
      ['Dritter Schritt hier lang', 'Vierter Schritt hier lang'],
    ]);
    expect(merged).toEqual(['Erster Schritt hier lang', 'Zweiter Schritt hier lang', 'Dritter Schritt hier lang', 'Vierter Schritt hier lang']);
  });

  it('keeps the first line of a page that does not overlap (decision 192)', () => {
    // second screenshot starts with a new step; its second line is long, but nothing repeats
    const merged = mergeOcrPages([
      ['Die Möhren schälen und fein reiben.', '80 g Möhren'],
      ['Für die Soße Joghurt, Zitrone, Dill und', 'Knoblauch verrühren. Mit Salz abschmecken.', '150 g Joghurt'],
    ]);
    expect(merged).toEqual([
      'Die Möhren schälen und fein reiben.',
      '80 g Möhren',
      'Für die Soße Joghurt, Zitrone, Dill und',
      'Knoblauch verrühren. Mit Salz abschmecken.',
      '150 g Joghurt',
    ]);
  });
});

const SCREEN = [
  '9:41',
  'Cremige Pilzpfanne',
  '35 Min',
  'Zutaten für 2 Portionen',
  '250 g Champignons',
  'Zwiebel 1 Stk',
  '2 EL Olivenöl',
  'Salz',
  '● ○ ○',
  'Zubereitung',
  '1. Die Champignons putzen und in Scheiben schneiden.',
  '2. Zwiebel würfeln und im Öl glasig',
  'dünsten. Pilze dazugeben.',
  '3. Mit Salz abschmecken.',
];

describe('classifyLines', () => {
  it('classifies a typical app screenshot layout', () => {
    const c = classifyLines(SCREEN);
    expect(c.servings).toBe(2);
    const kind = (text: string) => c.lines.find((l) => l.text === text)?.kind;
    expect(kind('Cremige Pilzpfanne')).toBe('title');
    expect(kind('9:41')).toBe('ignore');
    expect(kind('35 Min')).toBe('ignore');
    expect(kind('Zutaten für 2 Portionen')).toBe('ignore');
    expect(kind('250 g Champignons')).toBe('ingredient');
    expect(kind('Zwiebel 1 Stk')).toBe('ingredient');
    expect(kind('Salz')).toBe('ingredient');
    expect(kind('● ○ ○')).toBe('ignore');
    expect(kind('dünsten. Pilze dazugeben.')).toBe('step');
  });

  it('assembles title, normalised ingredients and joined steps', () => {
    const r = assembleRecipe(classifyLines(SCREEN).lines);
    expect(r.title).toBe('Cremige Pilzpfanne');
    expect(r.ingredients).toEqual(['250 g Champignons', '1 Stk Zwiebel', '2 EL Olivenöl', 'Salz']);
    expect(r.steps).toEqual([
      'Die Champignons putzen und in Scheiben schneiden.',
      'Zwiebel würfeln und im Öl glasig dünsten. Pilze dazugeben.',
      'Mit Salz abschmecken.',
    ]);
  });

  it('works without headings', () => {
    const c = classifyLines(['Nudelsalat', '200 g Nudeln', '1 Gurke', 'Die Nudeln kochen und mit allen anderen Zutaten vermengen.']);
    expect(c.lines.map((l) => l.kind)).toEqual(['title', 'ingredient', 'ingredient', 'step']);
  });

  it('joins consecutive title lines into one title and marks unsure OCR text', () => {
    const c = classifyLines(['Ofen-K4rtoffeln ;| m', 'mit Kräuterquark', 'Zutaten für 2 Portionen', '500 g Kartoffeln']);
    expect(c.lines.slice(0, 2).map((l) => l.kind)).toEqual(['title', 'title']);
    expect(c.lines[0]!.textUncertain).toBe(true);
    expect(c.lines[1]!.textUncertain).toBeUndefined();
    const r = assembleRecipe(c.lines);
    expect(r.title).toBe('Ofen-K4rtoffeln ;| m mit Kräuterquark');
    expect(r.titleUncertain).toBe(true);
  });

  it('joins a title broken at a hyphen', () => {
    const lines = [
      { text: 'Linsen-Gemüse-', kind: 'title' as const },
      { text: 'Eintopf', kind: 'title' as const },
      { text: 'Seite 2', kind: 'ignore' as const },
      { text: 'mit Brot', kind: 'title' as const },
    ];
    const r = assembleRecipe(lines);
    expect(r.title).toBe('Linsen-Gemüse-Eintopf mit Brot');
    expect(r.titleUncertain).toBe(false);
  });

  it('flags garbled text but not normal titles', () => {
    for (const ok of ['Cremige Pilzpfanne', 'Linsen-Dal mit Reis', 'Pasta à la Mamma', '3-Zutaten-Brot', 'Tomatensuppe (vegan)']) expect(looksGarbled(ok), ok).toBe(false);
    for (const bad of ['0fen-K4rt0ffeln', 'Kar t ffel n', '~~Sa|at /// mit', 'Ge#müse%pf@nne']) expect(looksGarbled(bad), bad).toBe(true);
  });

  it('ignores social media lines and keeps numbered steps as steps (U15)', () => {
    const c = classifyLines([
      '@kochlisa · 2 Tage',
      'Folgen',
      'Schnelle Linsensuppe',
      'Zutaten:',
      '🧅 1 Zwiebel',
      '• 200 g rote Linsen',
      '1. Zwiebel würfeln',
      '2. Linsen 15 Minuten kochen.',
      '♥ 12,4K',
      '💬 230',
      '#vegan #suppe',
      'Alle 230 Kommentare ansehen',
      '… mehr',
    ]);
    const kinds = Object.fromEntries(c.lines.map((l) => [l.text, l.kind]));
    expect(kinds).toEqual({
      '@kochlisa · 2 Tage': 'ignore',
      Folgen: 'ignore',
      'Schnelle Linsensuppe': 'title',
      'Zutaten:': 'ignore',
      '1 Zwiebel': 'ingredient',
      '200 g rote Linsen': 'ingredient',
      '1. Zwiebel würfeln': 'step',
      '2. Linsen 15 Minuten kochen.': 'step',
      '12,4K': 'ignore',
      '230': 'ignore',
      '#vegan #suppe': 'ignore',
      'Alle 230 Kommentare ansehen': 'ignore',
      '… mehr': 'ignore',
    });
    expect(assembleRecipe(c.lines).title).toBe('Schnelle Linsensuppe');
  });

  it('detects ingredient shapes', () => {
    expect(looksLikeIngredient('2 Zwiebeln')).toBe(true);
    expect(looksLikeIngredient('1,5 kg Kartoffeln')).toBe(true);
    expect(looksLikeIngredient('½ TL Salz')).toBe(true);
    expect(looksLikeIngredient('Mehl 250 g')).toBe(true);
    expect(looksLikeIngredient('Die Zwiebeln schälen und hacken.')).toBe(false);
    expect(normalizeIngredientLine('Mehl 250 g')).toBe('250 g Mehl');
  });
});

describe('screenshot grouping', () => {
  const mk = (id: string, sec: number) => ({ id, name: `${id}.png`, lastModified: sec * 1000 });
  it('splits on gaps larger than 90 s and sorts by time', () => {
    const g = groupScreenshots([mk('c', 300), mk('a', 0), mk('b', 20), mk('d', 330), mk('e', 1000)]);
    expect(g.map((x) => x.map((i) => i.id))).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
    expect(groupScreenshots([])).toEqual([]);
  });

  it('moves, merges and splits groups', () => {
    const groups = [[{ id: 'a' }, { id: 'b' }], [{ id: 'c' }]];
    expect(moveImage(groups, 'b', 1).map((g) => g.map((x) => x.id))).toEqual([['a'], ['c', 'b']]);
    expect(moveImage(groups, 'c', 0).map((g) => g.map((x) => x.id))).toEqual([['a', 'b', 'c']]);
    expect(moveImage(groups, 'a', 'new').map((g) => g.map((x) => x.id))).toEqual([['b'], ['c'], ['a']]);
    expect(mergeWithPrevious(groups, 1).map((g) => g.map((x) => x.id))).toEqual([['a', 'b', 'c']]);
    expect(splitGroup(groups, 0, 1).map((g) => g.map((x) => x.id))).toEqual([['a'], ['b'], ['c']]);
    expect(reorder(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});

describe('classifyLines: step after a step with ingredient labels', () => {
  it('keeps a first step line that lists ingredient names without amounts and ends with "und"', () => {
    const c = classifyLines([
      '½ Gurke',
      '1 Bund Dill',
      '150 g Joghurt',
      'Zitrone',
      'Die Gurke waschen und in feine Scheiben hobeln.',
      '½ Gurke',
      '06',
      'Joghurt Dill Zitrone und',
      'Salz verrühren. Über die Gurke geben.',
      '150 g Joghurt 1 Bund Dill',
    ]);
    const steps = assembleRecipe(c.lines).steps;
    expect(steps).toEqual(['Die Gurke waschen und in feine Scheiben hobeln.', 'Joghurt Dill Zitrone und Salz verrühren. Über die Gurke geben.']);
  });

  it('keeps it when the line has commas', () => {
    const c = classifyLines([
      'Gurkensalat',
      '150 g Joghurt',
      '1 Bund Dill',
      'Die Gurke waschen und in feine Scheiben hobeln.',
      'Für die Soße Joghurt, Dill, Zitrone und',
      'Salz verrühren. Über die Gurke geben.',
    ]);
    expect(assembleRecipe(c.lines).steps[1]).toBe('Für die Soße Joghurt, Dill, Zitrone und Salz verrühren. Über die Gurke geben.');
  });
});

describe('classifyLines: recipe name after the last step', () => {
  it('ignores the title when a later screenshot repeats it after the steps', () => {
    const c = classifyLines([
      'Gurkensalat mit Dill',
      'Zutaten',
      '1 Gurke',
      '150 g Joghurt',
      'Die Gurke waschen und in feine Scheiben hobeln.',
      'Joghurt mit Dill verrühren und über die Gurke geben.',
      'Gurkensalat mit Dill',
      'Guten Appetit!',
    ]);
    expect(assembleRecipe(c.lines).steps).toEqual([
      'Die Gurke waschen und in feine Scheiben hobeln.',
      'Joghurt mit Dill verrühren und über die Gurke geben.',
    ]);
  });

  it('keeps a last step that starts with the name of the dish', () => {
    const c = classifyLines([
      'Gurkensalat mit Dill',
      'Zutaten',
      '1 Gurke',
      'Die Gurke waschen und in feine Scheiben hobeln.',
      'Gurkensalat mit Dill und Brot',
      'servieren.',
    ]);
    expect(assembleRecipe(c.lines).steps[1]).toBe('Gurkensalat mit Dill und Brot servieren.');
  });
});

describe('transition line as start of the steps (decision 220)', () => {
  it('reads the lines after "Alles parat?" as steps, without a title', () => {
    const c = classifyLines(['Alles parat?', 'Den Ofen auf 200 °C vorheizen.', 'Die Kartoffeln schälen und', 'in Würfel schneiden.']);
    expect(c.lines.map((l) => l.kind)).toEqual(['ignore', 'step', 'step', 'step']);
    const r = assembleRecipe(c.lines);
    expect(r.title).toBe('');
    expect(r.steps).toEqual(['Den Ofen auf 200 °C vorheizen.', 'Die Kartoffeln schälen und in Würfel schneiden.']);
  });

  it('works the same with line positions and after an ingredient list', () => {
    const c = classifyLines([
      { text: 'Erfundene Ofenkartoffeln', blockStart: true },
      { text: '500 g Kartoffeln', blockStart: true },
      { text: '1 EL Öl', blockStart: false },
      { text: "Los geht's!", blockStart: true },
      { text: 'Den Ofen auf 200 °C vorheizen.', blockStart: true },
    ]);
    expect(c.lines.map((l) => l.kind)).toEqual(['title', 'ingredient', 'ingredient', 'ignore', 'step']);
  });
});

describe('wrapped step line that starts with a number (decision 221)', () => {
  const kindsOf = (lines: { kind: string }[]) => lines.map((l) => l.kind);

  it('is no ingredient when a time follows the number and the sentence ends', () => {
    expect(looksLikeIngredient('40 Minuten backen.')).toBe(false);
    expect(looksLikeIngredient('20 Min. ruhen lassen.')).toBe(false);
    expect(looksLikeIngredient('1 Std. ziehen lassen.')).toBe(false);
    expect(looksLikeIngredient('40 g Butter')).toBe(true);
    expect(looksLikeIngredient('2 Zwiebeln')).toBe(true);
  });

  it('continues an open step, with and without a heading', () => {
    const afterHeading = classifyLines(['Zubereitung', 'Den Auflauf in den Ofen schieben und', '40 Minuten backen.']).lines;
    expect(kindsOf(afterHeading)).toEqual(['ignore', 'step', 'step']);
    expect(assembleRecipe(afterHeading).steps).toEqual(['Den Auflauf in den Ofen schieben und 40 Minuten backen.']);

    const noHeading = classifyLines(['Erfundener Auflauf', '200 g Nudeln', 'Den Auflauf in den Ofen schieben und', '40 Minuten backen.']).lines;
    expect(kindsOf(noHeading)).toEqual(['title', 'ingredient', 'step', 'step']);
    expect(assembleRecipe(noHeading).steps).toEqual(['Den Auflauf in den Ofen schieben und 40 Minuten backen.']);
  });

  it('continues an open step with an amount at the start ("2 EL Öl untermischen")', () => {
    const lines = classifyLines(['Erfundener Auflauf', '200 g Nudeln', 'Die Nudeln in Salzwasser kochen, dann', '2 EL Öl untermischen']).lines;
    expect(kindsOf(lines)).toEqual(['title', 'ingredient', 'step', 'step']);
  });

  it('continues within a text block, not across one (line positions)', () => {
    const same = classifyLines([
      { text: 'Erfundener Auflauf', blockStart: true },
      { text: '200 g Nudeln', blockStart: true },
      { text: 'Den Auflauf in den Ofen schieben und', blockStart: true },
      { text: '40 Minuten backen.', blockStart: false },
    ]).lines;
    expect(kindsOf(same)).toEqual(['title', 'ingredient', 'step', 'step']);
    expect(assembleRecipe(same).steps).toEqual(['Den Auflauf in den Ofen schieben und 40 Minuten backen.']);

    // a new block below an open step: an amount line is an ingredient (label bar), a sentence a new step
    const label = classifyLines([
      { text: 'Zubereitung', blockStart: true },
      { text: 'Die Nudeln in den Topf geben und', blockStart: true },
      { text: '200 g Nudeln', blockStart: true },
    ]).lines;
    expect(kindsOf(label)).toEqual(['ignore', 'step', 'ingredient']);
    const next = classifyLines([
      { text: 'Zubereitung', blockStart: true },
      { text: 'Die Nudeln in den Topf geben und', blockStart: true },
      { text: '40 Minuten backen.', blockStart: true },
    ]).lines;
    expect(kindsOf(next)).toEqual(['ignore', 'step', 'step']);
    expect(assembleRecipe(next).steps).toHaveLength(2);
  });

  it('keeps an ingredient line after a finished step', () => {
    const lines = classifyLines(['Erfundener Auflauf', '200 g Nudeln', 'Den Ofen auf 200 °C vorheizen.', '40 g Butter']).lines;
    expect(kindsOf(lines)).toEqual(['title', 'ingredient', 'step', 'ingredient']);
    const steps = classifyLines(['Zubereitung', 'Den Ofen auf 200 °C vorheizen.', '40 g Butter']).lines;
    expect(kindsOf(steps)).toEqual(['ignore', 'step', 'ingredient']);
    const positioned = classifyLines([
      { text: 'Zubereitung', blockStart: true },
      { text: 'Den Ofen auf 200 °C vorheizen.', blockStart: true },
      { text: '40 g Butter', blockStart: false },
    ]).lines;
    expect(kindsOf(positioned)).toEqual(['ignore', 'step', 'ingredient']);
  });
});

describe('assembleRecipe stepLines (decision 218)', () => {
  it('lists the lines each step was built from', () => {
    const lines = classifyLines(['Zubereitung', '1. Den Ofen vorheizen.', '2. Die Kartoffeln schälen und', 'in Würfel schneiden.', 'Guten Appetit!', '3. Alles backen.']).lines;
    const r = assembleRecipe(lines);
    expect(r.steps).toEqual(['Den Ofen vorheizen.', 'Die Kartoffeln schälen und in Würfel schneiden.', 'Alles backen.']);
    expect(r.stepLines).toEqual([[1], [2, 3], [5]]);
  });

  it('follows the text blocks with line positions', () => {
    const r = assembleRecipe([
      { text: 'Die Zwiebel schneiden.', kind: 'step', blockStart: true },
      { text: 'Dann anbraten.', kind: 'step', blockStart: false },
      { text: '1 Zwiebel', kind: 'ignore', blockStart: true },
      { text: 'Servieren.', kind: 'step', blockStart: false },
    ]);
    expect(r.stepLines).toEqual([[0, 1], [3]]);
  });
});
