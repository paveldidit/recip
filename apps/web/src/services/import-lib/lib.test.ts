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
