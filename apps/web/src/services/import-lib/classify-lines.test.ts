import { describe, expect, it } from 'vitest';
import { assembleRecipe, classifyLines, type OcrTextLine } from './classify-lines';

/**
 * A screenshot of a post (decision 248): account line, post text, recipe in the description, then date,
 * comment sort switch and comments. All text is made up.
 */
const POST = [
  'koch.beispiel © Folgen',
  'Schnelle Tofu-Pfanne mit süßer Sauce, ideal für',
  'den Feierabend und in einer Pfanne gemacht.',
  'Zutaten für die Pfanne (zwei Personen)',
  '* 300 g Tofu',
  '* 1 Paprika',
  '* 2 EL Sojasauce',
  'Für die süße Sauce:',
  '* 3 EL Ahornsirup',
  '* 1 TL Speisestärke',
  'Sesam & Frühlingszwiebeln zum Topping',
  'Zubereitung:',
  '1. Tofu in Stücke schneiden und trocken tupfen.',
  '2. Tofu in Öl knusprig braten.',
  '3. Paprika dazugeben und kurz mitbraten.',
  '4. Zutaten für die Sauce verrühren und dazugeben.',
  '5. Mit Sesam und Frühlingszwiebeln bestreuen.',
  '#tofurezept #pfanne #feierabend ...',
  '23. Mai',
  'Für dich v',
  'testkonto_ & 16 Wo. fe',
  'do not know! Instant follow for the journey 2',
  'koch.beispiel # 13 Wo. - Verfasser',
  'das sieht so lecker aus @',
];

const IGNORED = [
  'koch.beispiel © Folgen',
  'Schnelle Tofu-Pfanne mit süßer Sauce, ideal für',
  'den Feierabend und in einer Pfanne gemacht.',
  'Zutaten für die Pfanne (zwei Personen)',
  'Zubereitung:',
  '#tofurezept #pfanne #feierabend ...',
  '23. Mai',
  'Für dich v',
  'testkonto_ & 16 Wo. fe',
  'do not know! Instant follow for the journey 2',
  'koch.beispiel # 13 Wo. - Verfasser',
  'das sieht so lecker aus @',
];

const withBlocks = (lines: string[]): OcrTextLine[] => lines.map((text, i) => ({ text, blockStart: i === 0 || /^(\d\.|Zutaten|Zubereitung|Für|#|23)/.test(text) }));

describe('classifyLines: post with comments (decision 248)', () => {
  for (const [name, input] of [
    ['without positions', POST],
    ['with blockStart', withBlocks(POST)],
  ] as const) {
    it(`ignores account, post text, hashtags, date and comments ${name}`, () => {
      const c = classifyLines(input);
      const kind = (text: string) => c.lines.find((l) => l.text === text)?.kind;
      for (const text of IGNORED) expect([text, kind(text)]).toEqual([text, 'ignore']);
      expect(c.servings).toBe(2);
      const r = assembleRecipe(c.lines);
      expect(r.title).toBe('');
      expect(r.ingredients).toEqual([
        '300 g Tofu',
        '1 Paprika',
        '2 EL Sojasauce',
        'Für die süße Sauce:',
        '3 EL Ahornsirup',
        '1 TL Speisestärke',
        'Sesam & Frühlingszwiebeln zum Topping',
      ]);
      expect(r.steps).toEqual([
        'Tofu in Stücke schneiden und trocken tupfen.',
        'Tofu in Öl knusprig braten.',
        'Paprika dazugeben und kurz mitbraten.',
        'Zutaten für die Sauce verrühren und dazugeben.',
        'Mit Sesam und Frühlingszwiebeln bestreuen.',
      ]);
    });
  }

  it('finds a recipe in the first comment', () => {
    const c = classifyLines([
      'Gemüsecurry',
      'Für dich v',
      'koch.beispiel # 13 Wo. - Verfasser',
      'Hier das Rezept',
      '200 g Reis',
      '1 TL Currypulver',
      '400 ml Kokosmilch',
      '1. Reis waschen und kochen.',
      '2. Curry in der Kokosmilch köcheln.',
      'testkonto_ & 2 Tage',
      'lecker, mache ich morgen',
    ]);
    const r = assembleRecipe(c.lines);
    expect(r.title).toBe('Gemüsecurry');
    expect(r.ingredients).toEqual(['200 g Reis', '1 TL Currypulver', '400 ml Kokosmilch']);
    expect(r.steps).toEqual(['Reis waschen und kochen.', 'Curry in der Kokosmilch köcheln.']);
    const kind = (text: string) => c.lines.find((l) => l.text === text)?.kind;
    expect(kind('Hier das Rezept')).toBe('ignore');
    expect(kind('lecker, mache ich morgen')).toBe('ignore');
  });

  it('goes on with the steps of a second screenshot after the comments', () => {
    const c = classifyLines([
      'Zutaten:',
      '300 g Tofu',
      'Zubereitung',
      '1. Tofu in Stücke schneiden.',
      '2. Tofu braten.',
      'Alle 12 Kommentare ansehen',
      'testkonto_ & 16 Wo.',
      'super Idee',
      '3. Paprika dazugeben und mitbraten.',
      '4. Mit Sesam bestreuen.',
    ]);
    expect(assembleRecipe(c.lines).steps).toEqual([
      'Tofu in Stücke schneiden.',
      'Tofu braten.',
      'Paprika dazugeben und mitbraten.',
      'Mit Sesam bestreuen.',
    ]);
    expect(c.lines.find((l) => l.text === 'super Idee')?.kind).toBe('ignore');
  });

  it('keeps short steps, numbered ingredients and dates apart', () => {
    const c = classifyLines(['Zutaten', '1. 200 g Mehl', '2. 1 Ei', 'Zubereitung', '1. Mehl sieben.', '2. Tofu braten.', '23. Mai', 'May 23', '23. Mai 2026']);
    expect(c.lines.map((l) => l.kind)).toEqual(['ignore', 'ingredient', 'ingredient', 'ignore', 'step', 'step', 'ignore', 'ignore', 'ignore']);
  });

  it('does not start the comment section at the author line above the post', () => {
    const c = classifyLines(['testkonto_ · 2 Std.', 'Linsensuppe', 'Zutaten', '200 g Linsen', '1. Linsen kochen.']);
    expect(c.lines.map((l) => l.kind)).toEqual(['ignore', 'title', 'ignore', 'ingredient', 'step']);
  });

  it('keeps a heading-like wrapped step line inside an open step', () => {
    const c = classifyLines(['Zubereitung', 'Gemüse schneiden, dann alle', 'Zutaten für die Sauce in einer Schüssel', 'gut verrühren.']);
    expect(c.lines.map((l) => l.kind)).toEqual(['ignore', 'step', 'step', 'step']);
  });

  it('reads number words for servings', () => {
    expect(classifyLines(['Zutaten für vier Personen', '200 g Mehl']).servings).toBe(4);
    expect(classifyLines(['Zutaten (2 Portionen)', '200 g Mehl']).servings).toBe(2);
  });
});
