import { describe, expect, it } from 'vitest';
import { findUnit, isGroupHeader, parseIngredientLine, parseNumber, type ParsedIngredient } from '../src';

const findUnitId = (t: string) => findUnit(t)?.id;

type Expected = Omit<ParsedIngredient, 'raw'>;

function parse(line: string, language: 'de' | 'en'): Expected {
  const { raw, ...rest } = parseIngredientLine(line, { language });
  expect(raw).toBe(line.trim());
  return rest;
}

const de: [string, Expected][] = [
  ['200 g Mehl', { amount: 200, unit: 'g', name: 'Mehl' }],
  ['200g Mehl', { amount: 200, unit: 'g', name: 'Mehl' }],
  ['500 Gramm Hackfleisch', { amount: 500, unit: 'g', name: 'Hackfleisch' }],
  ['250 gr. Zucker', { amount: 250, unit: 'g', name: 'Zucker' }],
  ['1 kg Kartoffeln', { amount: 1, unit: 'kg', name: 'Kartoffeln' }],
  ['1,5 kg Rindfleisch', { amount: 1.5, unit: 'kg', name: 'Rindfleisch' }],
  ['250 ml Milch', { amount: 250, unit: 'ml', name: 'Milch' }],
  ['0,5 l Gemüsebrühe', { amount: 0.5, unit: 'l', name: 'Gemüsebrühe' }],
  ['2 EL Olivenöl', { amount: 2, unit: 'EL', name: 'Olivenöl' }],
  ['2 Esslöffel Olivenöl', { amount: 2, unit: 'EL', name: 'Olivenöl' }],
  ['3 Eßl. Sojasauce', { amount: 3, unit: 'EL', name: 'Sojasauce' }],
  ['1 TL Salz', { amount: 1, unit: 'TL', name: 'Salz' }],
  ['½ TL Zimt', { amount: 0.5, unit: 'TL', name: 'Zimt' }],
  ['1/2 TL Kurkuma', { amount: 0.5, unit: 'TL', name: 'Kurkuma' }],
  ['1 1/2 EL Honig', { amount: 1.5, unit: 'EL', name: 'Honig' }],
  ['1½ EL Honig', { amount: 1.5, unit: 'EL', name: 'Honig' }],
  ['1 ½ Tassen Reis', { amount: 1.5, unit: 'Tasse', name: 'Reis' }],
  ['¼ l Sahne', { amount: 0.25, unit: 'l', name: 'Sahne' }],
  ['2-3 Zwiebeln', { amount: 2, amountMax: 3, name: 'Zwiebeln' }],
  ['2–3 Zwiebeln', { amount: 2, amountMax: 3, name: 'Zwiebeln' }],
  ['2 bis 3 EL Zitronensaft', { amount: 2, amountMax: 3, unit: 'EL', name: 'Zitronensaft' }],
  ['100-150 g Feta', { amount: 100, amountMax: 150, unit: 'g', name: 'Feta' }],
  ['1 Prise Salz', { amount: 1, unit: 'Prise', name: 'Salz' }],
  ['eine Prise Zucker', { amount: 1, unit: 'Prise', name: 'Zucker' }],
  ['1 Msp. Muskat', { amount: 1, unit: 'Msp', name: 'Muskat' }],
  ['1 Bund Petersilie', { amount: 1, unit: 'Bund', name: 'Petersilie' }],
  ['½ Bund Schnittlauch', { amount: 0.5, unit: 'Bund', name: 'Schnittlauch' }],
  ['2 Dosen Tomaten', { amount: 2, unit: 'Dose', name: 'Tomaten' }],
  ['1 Pck. Vanillezucker', { amount: 1, unit: 'Pck', name: 'Vanillezucker' }],
  ['1 Päckchen Backpulver', { amount: 1, unit: 'Pck', name: 'Backpulver' }],
  ['3 Zehen Knoblauch', { amount: 3, unit: 'Zehe', name: 'Knoblauch' }],
  ['2 Knoblauchzehen', { amount: 2, name: 'Knoblauchzehen' }],
  ['3 Eier', { amount: 3, name: 'Eier' }],
  ['4 Stk. Tomaten', { amount: 4, unit: 'Stk', name: 'Tomaten' }],
  ['4 Stück Tomaten', { amount: 4, unit: 'Stk', name: 'Tomaten' }],
  ['2 Scheiben Toast', { amount: 2, unit: 'Scheibe', name: 'Toast' }],
  ['1 Stange Lauch', { amount: 1, unit: 'Stange', name: 'Lauch' }],
  ['2 Stiele Basilikum', { amount: 2, unit: 'Zweig', name: 'Basilikum' }],
  ['1 Handvoll Rucola', { amount: 1, unit: 'Handvoll', name: 'Rucola' }],
  ['1 Becher Joghurt', { amount: 1, unit: 'Becher', name: 'Joghurt' }],
  ['1 Glas Gurken', { amount: 1, unit: 'Glas', name: 'Gurken' }],
  ['2 Flaschen Bier', { amount: 2, unit: 'Flasche', name: 'Bier' }],
  ['etwas Salz', { name: 'Salz' }],
  ['Salz nach Belieben', { name: 'Salz', note: 'nach belieben' }],
  ['Pfeffer n. B.', { name: 'Pfeffer', note: 'nach belieben' }],
  ['Salz und Pfeffer', { name: 'Salz und Pfeffer' }],
  ['Salz, Pfeffer', { name: 'Salz', note: 'Pfeffer' }],
  ['ein paar Blätter Basilikum', { name: 'Blätter Basilikum' }],
  ['1 Zwiebel, fein gewürfelt', { amount: 1, name: 'Zwiebel', note: 'fein gewürfelt' }],
  ['2 EL Olivenöl, plus extra zum Braten', { amount: 2, unit: 'EL', name: 'Olivenöl', note: 'plus extra zum Braten' }],
  ['3 große Kartoffeln (mehligkochend)', { amount: 3, name: 'Kartoffeln', note: 'groß, mehligkochend' }],
  ['1 kleine Zucchini (ca. 200 g)', { amount: 1, name: 'Zucchini', note: 'klein, ca. 200 g' }],
  ['1 Dose (400 g) Kichererbsen', { amount: 1, unit: 'Dose', name: 'Kichererbsen', note: '400 g' }],
  ['1 Dose Kichererbsen (400 g)', { amount: 1, unit: 'Dose', name: 'Kichererbsen', note: '400 g' }],
  ['1 große Dose Mais', { amount: 1, unit: 'Dose', name: 'Mais', note: 'groß' }],
  // F16: abbreviated size words before a unit; "2 kleine Zwiebeln" (no unit) keeps size as note, no unit
  ['1 kl. Bund Koriander', { amount: 1, unit: 'Bund', name: 'Koriander', note: 'klein' }],
  ['1 gr. Dose Tomaten', { amount: 1, unit: 'Dose', name: 'Tomaten', note: 'groß' }],
  ['½ kleines Bund Petersilie', { amount: 0.5, unit: 'Bund', name: 'Petersilie', note: 'klein' }],
  ['2 kleine Zwiebeln', { amount: 2, name: 'Zwiebeln', note: 'klein' }],
  ['1 kl. Zwiebel', { amount: 1, name: 'Zwiebel', note: 'klein' }],
  // "gr." before a name (not a unit) stays grams
  ['200 gr. Mehl', { amount: 200, unit: 'g', name: 'Mehl' }],
  ['2 gehäufte EL Mehl', { amount: 2, unit: 'EL', name: 'Mehl', note: 'gehäuft' }],
  ['200 g Mehl (Type 405)', { amount: 200, unit: 'g', name: 'Mehl', note: 'Type 405' }],
  ['1 Zitrone, Saft und Schale', { amount: 1, name: 'Zitrone', note: 'Saft und Schale' }],
  ['Saft von 1 Zitrone', { name: 'Saft von 1 Zitrone' }],
  ['- 200 g Butter', { amount: 200, unit: 'g', name: 'Butter' }],
  ['• 2 EL Senf', { amount: 2, unit: 'EL', name: 'Senf' }],
  ['1. 2 Eier', { amount: 2, name: 'Eier' }],
  ['1 TL Chiliflocken (optional)', { amount: 1, unit: 'TL', name: 'Chiliflocken', optional: true }],
  ['Petersilie, evtl. zum Garnieren', { name: 'Petersilie', note: 'zum Garnieren', optional: true }],
  ['eine halbe Zitrone', { amount: 0.5, name: 'Zitrone' }],
  ['zwei Karotten', { amount: 2, name: 'Karotten' }],
  ['ca. 200 g Spinat', { amount: 200, unit: 'g', name: 'Spinat' }],
  ['100 ml Weißwein (trocken)', { amount: 100, unit: 'ml', name: 'Weißwein', note: 'trocken' }],
  ['2 EL (30 ml) Öl', { amount: 2, unit: 'EL', name: 'Öl' }],
  ['400 g Spaghetti', { amount: 400, unit: 'g', name: 'Spaghetti' }],
  ['2 EL Mandelblättchen', { amount: 2, unit: 'EL', name: 'Mandelblättchen' }],
  ['3 TL Backpulver, gestrichen', { amount: 3, unit: 'TL', name: 'Backpulver', note: 'gestrichen' }],
  ['2 Tassen Wasser', { amount: 2, unit: 'Tasse', name: 'Wasser' }],
];

const en: [string, Expected][] = [
  ['2 cups all-purpose flour', { amount: 2, unit: 'cup', name: 'all-purpose flour' }],
  ['1 1/2 cups sugar', { amount: 1.5, unit: 'cup', name: 'sugar' }],
  ['1-1/2 cups milk', { amount: 1.5, unit: 'cup', name: 'milk' }],
  ['½ cup butter, softened', { amount: 0.5, unit: 'cup', name: 'butter', note: 'softened' }],
  ['2 tbsp olive oil', { amount: 2, unit: 'EL', name: 'olive oil' }],
  ['1 tsp salt', { amount: 1, unit: 'TL', name: 'salt' }],
  ['1.5 tsp baking powder', { amount: 1.5, unit: 'TL', name: 'baking powder' }],
  ['2 to 3 tablespoons lemon juice', { amount: 2, amountMax: 3, unit: 'EL', name: 'lemon juice' }],
  ['2-3 cloves garlic, minced', { amount: 2, amountMax: 3, unit: 'Zehe', name: 'garlic', note: 'minced' }],
  ['8 oz cream cheese', { amount: 8, unit: 'oz', name: 'cream cheese' }],
  ['1 lb ground beef', { amount: 1, unit: 'lb', name: 'ground beef' }],
  ['2 lbs potatoes', { amount: 2, unit: 'lb', name: 'potatoes' }],
  ['4 fl oz milk', { amount: 4, unit: 'floz', name: 'milk' }],
  ['1 pint cherry tomatoes', { amount: 1, unit: 'pint', name: 'cherry tomatoes' }],
  ['1 (14-ounce) can chickpeas, drained', { amount: 1, unit: 'Dose', name: 'chickpeas', note: '400 g, drained' }],
  ['1 can (15 oz) black beans', { amount: 1, unit: 'Dose', name: 'black beans', note: '430 g' }],
  ['2 (8 ounce) packages cream cheese', { amount: 2, unit: 'Pck', name: 'cream cheese', note: '225 g' }],
  ['1 cup (240 ml) water', { amount: 240, unit: 'ml', name: 'water' }],
  ['1 cup (125 g) flour', { amount: 125, unit: 'g', name: 'flour' }],
  ['200 g (7 oz) flour', { amount: 200, unit: 'g', name: 'flour' }],
  ['1 stick butter', { amount: 115, unit: 'g', name: 'butter' }],
  ['a pinch of salt', { amount: 1, unit: 'Prise', name: 'salt' }],
  ['one onion, diced', { amount: 1, name: 'onion', note: 'diced' }],
  ['two large eggs', { amount: 2, name: 'eggs', note: 'large' }],
  ['half an onion', { amount: 0.5, name: 'onion' }],
  ['salt and pepper to taste', { name: 'salt and pepper', note: 'to taste' }],
  ['Salt, to taste', { name: 'Salt', note: 'to taste' }],
  ['1 handful fresh basil leaves (optional)', { amount: 1, unit: 'Handvoll', name: 'fresh basil leaves', optional: true }],
  ['3 medium carrots, peeled and sliced', { amount: 3, name: 'carrots', note: 'medium, peeled and sliced' }],
  ['1 bunch cilantro', { amount: 1, unit: 'Bund', name: 'cilantro' }],
  ['2 sprigs thyme', { amount: 2, unit: 'Zweig', name: 'thyme' }],
  ['1 large red bell pepper, sliced', { amount: 1, name: 'red bell pepper', note: 'large, sliced' }],
  ['3/4 cup of milk', { amount: 0.75, unit: 'cup', name: 'milk' }],
  ['1 tablespoon (15 ml) soy sauce', { amount: 1, unit: 'EL', name: 'soy sauce' }],
];

describe('parseIngredientLine (de)', () => {
  it.each(de)('%s', (line, expected) => {
    expect(parse(line, 'de')).toEqual(expected);
  });
  it('has at least 55 German cases', () => expect(de.length).toBeGreaterThanOrEqual(55));
});

describe('parseIngredientLine (en)', () => {
  it.each(en)('%s', (line, expected) => {
    expect(parse(line, 'en')).toEqual(expected);
  });
  it('has at least 25 English cases', () => expect(en.length).toBeGreaterThanOrEqual(25));
});

describe('parseNumber', () => {
  it.each([
    ['1', 1],
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['½', 0.5],
    ['1½', 1.5],
    ['1 ½', 1.5],
    ['1/2', 0.5],
    ['1 1/2', 1.5],
    ['⅔', 2 / 3],
  ])('%s', (token, value) => expect(parseNumber(token)).toBeCloseTo(value as number, 5));
  it('rejects garbage', () => {
    expect(parseNumber('abc')).toBeUndefined();
    expect(parseNumber('1/0')).toBeUndefined();
  });
});

describe('size ranges and adjective lists (F68, decision 281)', () => {
  const parse = (line: string, language: 'de' | 'en' = 'de') => {
    const { raw: _raw, ...rest } = parseIngredientLine(line, { language });
    return rest;
  };
  it('moves a range of sizes into the note', () => {
    expect(parse('4 mittelgroße bis große festkochende Kartoffeln')).toEqual({ amount: 4, name: 'festkochende Kartoffeln', note: 'mittelgroß bis groß' });
    expect(parse('2 kleine bis mittelgroße Zwiebeln')).toEqual({ amount: 2, name: 'Zwiebeln', note: 'klein bis mittelgroß' });
    expect(parse('2 mittel- bis große Zwiebeln')).toEqual({ amount: 2, name: 'Zwiebeln', note: 'mittelgroß bis groß' });
    expect(parse('mittlere oder große Möhren')).toEqual({ name: 'Möhren', note: 'mittelgroß oder groß' });
    expect(parse('1 mittelgroße bis große Dose Tomaten')).toEqual({ amount: 1, unit: 'Dose', name: 'Tomaten', note: 'mittelgroß bis groß' });
    expect(parse('1 small to medium onion', 'en')).toEqual({ amount: 1, name: 'onion', note: 'small to medium' });
  });
  it('reads "kleine, feste Tomaten" as adjectives before the name', () => {
    expect(parse('3 kleine, feste Tomaten')).toEqual({ amount: 3, name: 'feste Tomaten', note: 'klein' });
    expect(parse('3 kleine, feste Tomaten, gewürfelt')).toEqual({ amount: 3, name: 'feste Tomaten', note: 'klein, gewürfelt' });
    expect(parse('1 Bund kleine, feste Radieschen')).toEqual({ amount: 1, unit: 'Bund', name: 'feste Radieschen', note: 'klein' });
    expect(parse('2 small, ripe tomatoes', 'en')).toEqual({ amount: 2, name: 'ripe tomatoes', note: 'small' });
  });
  it('leaves a comma alone when no adjective and noun follow', () => {
    expect(parse('2 große, in Scheiben')).toEqual({ amount: 2, name: 'große', note: 'in Scheiben' });
    expect(parse('2 large, finely chopped', 'en')).toEqual({ amount: 2, name: 'large', note: 'finely chopped' });
    expect(parse('2 große Eier, Größe M')).toEqual({ amount: 2, name: 'Eier', note: 'groß, Größe M' });
  });
});

describe('U17 parsing', () => {
  it('knows the German Pfund (500 g)', () => {
    expect(parse('1/2 Pfund Zucker', 'de')).toMatchObject({ name: 'Zucker' });
    expect(findUnitId('Pfund')).toBe('Pfund');
  });
  it('moves the purpose of an ingredient into the note', () => {
    expect(parse('etwas Puderzucker zum bestäuben', 'de')).toEqual({ name: 'Puderzucker', note: 'zum bestäuben' });
    expect(parse('Butter für die Form', 'de')).toEqual({ name: 'Butter', note: 'für die Form' });
  });
  it('treats "Für den Belag" as a heading without colon', () => {
    expect(isGroupHeader('Für den Belag')).toBe('Für den Belag');
    expect(isGroupHeader('For the sauce')).toBe('For the sauce');
    expect(isGroupHeader('Butter für die Form')).toBeUndefined();
  });
});

describe('isGroupHeader', () => {
  it.each([
    ['Für den Teig:', 'Für den Teig'],
    ['For the sauce:', 'For the sauce'],
    ['Sauce:', 'Sauce'],
    ['Dressing', undefined],
    ['## Topping', 'Topping'],
    ['**Für die Füllung**', 'Für die Füllung'],
    ['Zutaten:', undefined],
    ['200 g Mehl', undefined],
    ['Salz, Pfeffer:', undefined],
    ['', undefined],
  ])('%s', (line, expected) => expect(isGroupHeader(line)).toBe(expected));
});
