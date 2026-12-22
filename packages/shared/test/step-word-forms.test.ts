import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { IngredientCatalog, buildIngredient, findStepAmountSpans, formatAmount, germanFormPairs, nameForCount, scaleStepText, type Ingredient, type Language } from '../src';

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const lookup = (id: string) => catalog.get(id);
const german = [
  '2 Zwiebeln', '4 Eier', '2 Äpfel', '1 rote Paprika', '1 Dose Tomaten', '3 Zehen Knoblauch', '1 Zucchini', '1 Avocado', '1 Eigelb', '1 Zweig Rosmarin',
  '1 Salatgurke', '1 Granatapfel', '1 Zitrone', '1 Pomelo', '300 g Mehl', '1 Brötchen', '1 Melone', '1 Mandarine', '1 Glas Kapern', '2 EL Öl', '1 Orange',
].map((l) => buildIngredient(l, catalog));
const english = ['1 onion', '2 eggs', '1 clove garlic', '1 lemon', '1 can tomatoes', '1 potato'].map((l) => buildIngredient(l, catalog));

const scale = (step: string, factor: number, language: Language = 'de') => {
  const ingredients = language === 'en' ? english : german;
  return scaleStepText(step, findStepAmountSpans(step, ingredients, lookup), factor, formatAmount, { ingredients, lookup, language });
};
/** Doubles the first text, halves the second one. */
const both = (one: string, two: string, language?: Language) => {
  expect(scale(one, 2, language), one).toBe(two);
  expect(scale(two, 0.5, language), two).toBe(one);
};
const doubled = (step: string, out: string) => expect(scale(step, 2), step).toBe(out);
const halved = (step: string, out: string) => expect(scale(step, 0.5), step).toBe(out);

describe('words after a scaled number (F70, decision 283)', () => {
  it('changes the ingredient with the number, both ways', () => {
    both('1 Zwiebel würfeln.', '2 Zwiebeln würfeln.');
    both('1 Ei verquirlen.', '2 Eier verquirlen.');
    both('1 Frühlingszwiebel hacken, falls vorhanden.', '2 Frühlingszwiebeln hacken, falls vorhanden.');
    both('1 Salatgurke hobeln.', '2 Salatgurken hobeln.');
    both('1 Melone und 1 Mandarine schälen.', '2 Melonen und 2 Mandarinen schälen.');
    both('1 Orange auspressen.', '2 Orangen auspressen.');
    both('Saft von 1 Zitrone', 'Saft von 2 Zitronen');
  });

  it('knows umlauts, also in compounds', () => {
    both('1 Apfel reiben.', '2 Äpfel reiben.');
    both('1 Granatapfel entkernen.', '2 Granatäpfel entkernen.');
  });

  it('uses the singular up to one, the plural above', () => {
    halved('1 Zwiebel würfeln.', '½ Zwiebel würfeln.');
    expect(scale('2 Zwiebeln würfeln.', 0.25)).toBe('½ Zwiebel würfeln.');
    expect(scale('1 Zwiebel würfeln.', 1.5)).toBe('1 ½ Zwiebeln würfeln.');
    doubled('2 Zwiebeln würfeln.', '4 Zwiebeln würfeln.');
    doubled('1–2 Eier verquirlen.', '2–4 Eier verquirlen.');
    halved('1–2 Eier verquirlen.', '½–1 Ei verquirlen.');
    doubled('½–1 Zwiebel würfeln.', '1–2 Zwiebeln würfeln.');
  });

  it('changes a written-out unit and leaves the ingredient after it', () => {
    both('1 Dose Tomaten zugeben.', '2 Dosen Tomaten zugeben.');
    both('1 Zehe Knoblauch pressen.', '2 Zehen Knoblauch pressen.');
    both('1 Glas Kapern abtropfen lassen.', '2 Gläser Kapern abtropfen lassen.');
    both('Tomaten (1 Dose) zugeben.', 'Tomaten (2 Dosen) zugeben.');
    both('1 EL Öl erhitzen.', '2 EL Öl erhitzen.');
    doubled('Mit 1 Zweig Rosmarin braten.', 'Mit 2 Zweigen Rosmarin braten.');
  });

  it('inflects the adjectives in between when the form is sure', () => {
    both('1 rote Zwiebel würfeln.', '2 rote Zwiebeln würfeln.');
    both('1 großes Ei trennen.', '2 große Eier trennen.');
    both('1 sehr großes Ei trennen.', '2 sehr große Eier trennen.');
    doubled('1 mittelgroßer Apfel', '2 mittelgroße Äpfel');
    doubled('1 mittelgroßen Apfel schälen.', '2 mittelgroße Äpfel schälen.');
    both('Mit 1 großen Ei verrühren.', 'Mit 2 großen Eiern verrühren.');
    doubled('Mit 1 großer Zwiebel anbraten.', 'Mit 2 großen Zwiebeln anbraten.');
  });

  it('leaves adjective and noun alone when one of them is unsure', () => {
    // "1 mittelgroßer Apfel" or "1 mittelgroßen Apfel schälen"
    halved('2 mittelgroße Äpfel schälen.', '1 mittelgroße Äpfel schälen.');
    halved('2 reife Avocados schälen.', '1 reife Avocados schälen.');
    halved('Die 2 großen Zwiebeln schälen.', 'Die 1 großen Zwiebeln schälen.');
    halved('Die restlichen 2 großen Eier trennen.', 'Die restlichen 1 großen Eier trennen.');
    doubled('Das 1 große Ei trennen.', 'Das 2 große Ei trennen.');
    doubled('1 vorher geschälter Apfel', '2 vorher geschälter Apfel');
    doubled('1 super Apfel', '2 super Apfel');
    doubled('Saft 1 großer Zitrone', 'Saft 2 großer Zitrone');
  });

  it('uses the dative after "mit" and in a list after it', () => {
    both('Das Mehl mit 1 Ei verkneten.', 'Das Mehl mit 2 Eiern verkneten.');
    both('Schale von 1 Apfel', 'Schale von 2 Äpfeln');
    both('Mit ca. 1 Ei binden.', 'Mit ca. 2 Eiern binden.');
    both('Butter mit Zucker und 1 Ei verrühren.', 'Butter mit Zucker und 2 Eiern verrühren.');
    doubled('Butter mit 200 g Mehl, 1 Pck. Backpulver und 1 Ei verkneten.', 'Butter mit 400 g Mehl, 1 Pck. Backpulver und 2 Eiern verkneten.');
    halved('Mit den 2 Eiern verrühren.', 'Mit den 1 Ei verrühren.');
  });

  it('does not use the dative when the preposition does not reach the number', () => {
    both('Butter mit Zucker verrühren und 1 Ei zugeben.', 'Butter mit Zucker verrühren und 2 Eier zugeben.');
    both('Mit dem Schneebesen 1 Ei verquirlen.', 'Mit dem Schneebesen 2 Eier verquirlen.');
    both('In einer Schüssel Mehl, Zucker und 1 Ei verrühren.', 'In einer Schüssel Mehl, Zucker und 2 Eier verrühren.');
    both('Nach 5 Minuten 1 Ei zugeben.', 'Nach 5 Minuten 2 Eier zugeben.');
    both('Nach und nach 1 Ei unterrühren.', 'Nach und nach 2 Eier unterrühren.');
    both('Für den Teig 1 Ei verquirlen.', 'Für den Teig 2 Eier verquirlen.');
    both('Mit Salz würzen. 1 Ei zugeben.', 'Mit Salz würzen. 2 Eier zugeben.');
  });

  it('leaves the word when the case is open and the plural would show it', () => {
    doubled('Das Schnitzel in 1 Ei wenden.', 'Das Schnitzel in 2 Ei wenden.');
    doubled('Saft von 1 Zitrone und 1 Ei verrühren.', 'Saft von 2 Zitronen und 2 Ei verrühren.');
    doubled('Mit Crème fraîche und 1 Ei verrühren.', 'Mit Crème fraîche und 2 Ei verrühren.');
    // no difference: "Zwiebeln" in every case
    both('In 1 Zwiebel stecken.', 'In 2 Zwiebeln stecken.');
  });

  it('keeps words that stay the same after a number', () => {
    both('1 Zucchini raspeln.', '2 Zucchini raspeln.');
    both('1 rote Paprika würfeln.', '2 rote Paprika würfeln.');
    both('1 Eigelb verquirlen.', '2 Eigelb verquirlen.');
  });

  it('keeps unknown words, number words and split words', () => {
    doubled('1 Pomelo schälen.', '2 Pomelo schälen.');
    doubled('1 kleines Brötchen einweichen.', '2 kleines Brötchen einweichen.');
    doubled('Eine Zwiebel würfeln.', 'Eine Zwiebel würfeln.');
    doubled('1 Ei(er) trennen.', '2 Ei(er) trennen.');
    doubled('1 Zwiebel/Schalotte würfeln.', '2 Zwiebel/Schalotte würfeln.');
  });

  it('keeps articles and verbs', () => {
    halved('Die 2 Zwiebeln schälen, sie sollen glasig werden.', 'Die 1 Zwiebel schälen, sie sollen glasig werden.');
  });

  it('keeps the text letter for letter with unchanged servings', () => {
    for (const step of ['1 Zwiebeln würfeln.', '2 Ei mit 1 großes Apfel', 'Mit 2 Eier  verrühren.']) expect(scale(step, 1)).toBe(step);
    // the words only change when the number goes from one to more or back
    expect(scale('2 Zwiebel würfeln.', 2)).toBe('4 Zwiebel würfeln.');
  });

  it('changes English words only in known phrases', () => {
    both('Add 1 large onion, chopped.', 'Add 2 large onions, chopped.', 'en');
    both('Whisk 1 egg until foamy.', 'Whisk 2 eggs until foamy.', 'en');
    both('Add 1 can tomatoes and 1 clove garlic.', 'Add 2 cans tomatoes and 2 cloves garlic.', 'en');
    both('Peel 1 potato.', 'Peel 2 potatoes.', 'en');
    expect(scale('Add 1 lemon wedge.', 2, 'en')).toBe('Add 2 lemon wedge.');
  });

  it('changes nothing without the word source', () => {
    const step = '1 Zwiebel würfeln.';
    expect(scaleStepText(step, findStepAmountSpans(step, german, lookup), 2, formatAmount)).toBe('2 Zwiebel würfeln.');
  });

  it('takes no English word for a German singular', () => {
    const pairs = (baseData as Ingredient[]).flatMap(germanFormPairs);
    const singulars = new Set(pairs.map((p) => p.one));
    // a plural that is itself a singular ("melon" → "melone" → "melonen") would block the real one
    expect(pairs.filter((p) => singulars.has(p.many))).toEqual([]);
    expect(pairs.length).toBeGreaterThan(100);
  });
});

describe('ingredient names next to a number (F70, decision 283)', () => {
  const name = (written: string, many: boolean, language: Language = 'de') =>
    nameForCount(written, many, lookup(buildIngredient(`1 ${written}`, catalog).ingredientId ?? ''), language);

  it('uses the same forms as the step text', () => {
    expect(name('Zwiebel', true)).toBe('Zwiebeln');
    expect(name('Zwiebeln', false)).toBe('Zwiebel');
    expect(name('Äpfel', false)).toBe('Apfel');
    expect(name('Ei', true)).toBe('Eier');
    expect(name('Zucchini', true)).toBe('Zucchini');
    expect(name('Zwiebeln', true)).toBe('Zwiebeln');
  });

  it('inflects an adjective only when sure, also a capitalised one', () => {
    expect(name('rote Zwiebel', true)).toBe('rote Zwiebeln');
    expect(name('Rote Zwiebeln', false)).toBe('Rote Zwiebel');
    expect(nameForCount('große Eier', false, lookup('egg'))).toBe('großes Ei');
    expect(nameForCount('Große Eier', false, lookup('egg'))).toBe('Großes Ei');
    expect(nameForCount('reife Avocados', false, lookup('avocado'))).toBe('reife Avocados');
    expect(nameForCount('Schweizer Apfel', true, lookup('apple'))).toBe('Schweizer Apfel');
  });

  it('keeps unknown names and split words', () => {
    expect(name('Pomelo', true)).toBe('Pomelo');
    expect(nameForCount('Zwiebel(n)', true, lookup('onion'))).toBe('Zwiebel(n)');
    expect(nameForCount('Zwiebel', true, undefined)).toBe('Zwiebel');
  });

  it('changes English names', () => {
    expect(name('red onion', true, 'en')).toBe('red onions');
    expect(name('eggs, beaten', false, 'en')).toBe('egg, beaten');
  });
});
