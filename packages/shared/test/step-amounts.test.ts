import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { IngredientCatalog, buildIngredient, findStepAmountSpans, formatAmount, scaleStepText, stepIngredientAmounts, type Ingredient } from '../src';

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const lookup = (id: string) => catalog.get(id);
const ings = ['5 EL Olivenöl', '3 Zwiebeln', '250 g Butter', '200 ml Sahne', '4 Eier', '1 Prise Salz'].map((l) => buildIngredient(l, catalog));
const name = (i: number) => ings[i]!.ingredientId;

/** "ingredientId source amount unit" per item, e.g. "olive-oil step 2 EL". */
function run(steps: string[], index = steps.length - 1, list = ings): string[] {
  return stepIngredientAmounts(steps, index, list, lookup).items.map((it) =>
    [it.implied ? it.ingredient.name : list[it.ingredientIndex]!.ingredientId, it.source, it.quantity ? `${it.quantity.amount}${it.quantity.amountMax ? `-${it.quantity.amountMax}` : ''} ${it.quantity.unit ?? ''}`.trim() : '']
      .join(' ')
      .trim(),
  );
}

describe('stepIngredientAmounts', () => {
  it('takes the amount written before the ingredient', () => {
    expect(run(['2 EL Olivenöl in einer Pfanne erhitzen.'])).toEqual([`${name(0)} step 2 EL`]);
    expect(run(['2 EL gutes Olivenöl erhitzen.'])).toEqual([`${name(0)} step 2 EL`]);
    expect(run(['2 Zwiebeln schälen und würfeln.'])).toEqual([`${name(1)} step 2`]);
    expect(run(['2 große Zwiebeln schälen.'])).toEqual([`${name(1)} step 2`]);
  });

  it('takes an amount in brackets after the ingredient', () => {
    expect(run(['Das Olivenöl (2 EL) erhitzen.'])).toEqual([`${name(0)} step 2 EL`]);
    expect(run(['Die Butter (ca. 100 g) schmelzen.'])).toEqual([`${name(2)} step 100 g`]);
  });

  it('reads fractions, decimals and ranges', () => {
    expect(run(['1 ½ EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1.5 EL`]);
    expect(run(['1,5 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1.5 EL`]);
    expect(run(['1–2 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1-2 EL`]);
    expect(run(['1 bis 2 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} step 1-2 EL`]);
  });

  it('keeps a unit different from the list', () => {
    expect(run(['100 g Sahne unterrühren.'])).toEqual([`${name(3)} step 100 g`]);
    expect(run(['3 Esslöffel Butter schmelzen.'])).toEqual([`${name(2)} step 3 EL`]);
  });

  it('adds up the same ingredient named twice', () => {
    expect(run(['2 EL Olivenöl erhitzen, Zwiebeln darin anbraten und 1 EL Olivenöl nachgießen.'])).toEqual([`${name(0)} step 3 EL`, `${name(1)} list`]);
    expect(run(['1 EL Olivenöl erhitzen, später 1 TL Olivenöl dazu.'])).toEqual([`${name(0)} step 1.3333 EL`]);
    // units that do not fit together: the whole amount
    expect(run(['100 g Butter schmelzen, dann 1 Stück Butter dazu.'])).toEqual([`${name(2)} list`]);
  });

  it('ignores numbers that are no amount', () => {
    expect(run(['Die Zwiebeln 2 Minuten anbraten.'])).toEqual([`${name(1)} list`]);
    expect(run(['Im Ofen bei 200 °C backen, die Butter schmelzen.'])).toEqual([`${name(2)} list`]);
    expect(run(['Wie in Schritt 2 die Butter schmelzen.'])).toEqual([`${name(2)} list`]);
    expect(run(['Nach 10 Minuten in Olivenöl wenden.'])).toEqual([`${name(0)} list`]);
    expect(run(['2 Minuten rühren, dann Sahne dazugeben.'])).toEqual([`${name(3)} list`]);
    expect(run(['Die Butter aus Schritt 2 dazugeben.'])).toEqual([`${name(2)} list`]);
    expect(run(['Von 4 die Eier trennen.'])).toEqual([`${name(4)} list`]);
  });

  it('keeps the whole amount without a hint, as before', () => {
    expect(run(['Das Olivenöl erhitzen.'])).toEqual([`${name(0)} list`]);
    // the step names the full amount: nothing to mark
    expect(run(['5 EL Olivenöl erhitzen.'])).toEqual([`${name(0)} list`]);
  });

  it('understands half and the rest', () => {
    expect(run(['Die Hälfte der Butter schmelzen.'])).toEqual([`${name(2)} half 125 g`]);
    expect(run(['2 EL Olivenöl erhitzen.', 'Die Zwiebeln im restlichen Olivenöl anbraten.'])).toEqual([`${name(0)} rest 3 EL`, `${name(1)} list`]);
    expect(run(['Die Hälfte der Butter schmelzen.', 'Die restliche Butter unterheben.'])).toEqual([`${name(2)} rest 125 g`]);
    // without an earlier amount the rest is everything
    expect(run(['Das restliche Olivenöl erhitzen.'])).toEqual([`${name(0)} list`]);
    // an earlier step that took an unknown part
    expect(run(['Etwas Olivenöl erhitzen.', '2 EL Olivenöl dazu.', 'Das restliche Olivenöl dazu.'])).toEqual([`${name(0)} rest 3 EL`]);
    // mixed hints in one step: everything
    expect(run(['2 EL Olivenöl erhitzen, später das restliche Olivenöl dazu.'])).toEqual([`${name(0)} list`]);
  });

  it('reads English steps', () => {
    const en = ['5 tbsp olive oil', '250 g butter'].map((l) => buildIngredient(l, catalog, { language: 'en' }));
    expect(run(['Heat 2 tbsp of the olive oil in a pan.'], 0, en)).toEqual([`${en[0]!.ingredientId} step 2 EL`]);
    expect(run(['Melt half of the butter.'], 0, en)).toEqual([`${en[1]!.ingredientId} half 125 g`]);
  });
});

describe('water and salt as a tool (F20)', () => {
  const de = ['500 g Kartoffeln', '100 ml Wasser', '1 TL Salz', '200 g Pak Choi', '250 g Spaghetti'].map((l) => buildIngredient(l, catalog));
  const id = (i: number) => de[i]!.ingredientId;
  const r = (steps: string[]) => run(steps, steps.length - 1, de);

  it('shows water and salt without an amount in typical phrases', () => {
    expect(r(['Kartoffeln in Salzwasser kochen.'])).toEqual([`${id(0)} list`, `${id(1)} utility`, `${id(2)} utility`]);
    expect(r(['Die Spaghetti in reichlich kochendem Salzwasser bissfest garen.'])).toEqual([`${id(1)} utility`, `${id(2)} utility`, `${id(4)} list`]);
    expect(r(['Die Kartoffeln in kochendem Wasser 20 Minuten garen.'])).toEqual([`${id(0)} list`, `${id(1)} utility`]);
    expect(r(['Kartoffeln in gesalzenem Wasser weich kochen.'])).toEqual([`${id(0)} list`, `${id(1)} utility`, `${id(2)} utility`]);
    expect(r(['Pak Choi in Wasser kurz blanchieren.'])).toEqual([`${id(1)} utility`, `${id(3)} list`]);
    expect(r(['Wasser in einem großen Topf zum Kochen bringen.'])).toEqual([`${id(1)} utility`]);
    expect(r(['Wasser aufsetzen.'])).toEqual([`${id(1)} utility`]);
    expect(r(['Etwas Nudelwasser zur Soße geben.'])).toEqual([`${id(1)} utility`]);
    expect(r(['Das Kochwasser auffangen.'])).toEqual([`${id(1)} utility`]);
  });

  it('keeps salt named outside the water phrase', () => {
    expect(r(['Kartoffeln in Salzwasser kochen und mit Salz abschmecken.'])).toEqual([`${id(0)} list`, `${id(1)} utility`, `${id(2)} list`]);
  });

  it('keeps an amount the step names', () => {
    expect(r(['100 ml Wasser angießen.'])).toEqual([`${id(1)} list`]);
    expect(r(['50 ml Wasser angießen.'])).toEqual([`${id(1)} step 50 ml`]);
    expect(r(['Das Wasser angießen.'])).toEqual([`${id(1)} list`]);
  });

  it('leaves out water for rinsing', () => {
    expect(r(['Pak Choi unter fließendem Wasser waschen.'])).toEqual([`${id(3)} list`]);
    expect(r(['Die Spaghetti abgießen und mit kaltem Wasser abschrecken.'])).toEqual([`${id(4)} list`]);
    expect(r(['Pak Choi in Eiswasser abschrecken.'])).toEqual([`${id(3)} list`]);
    // a rinse next to a real use: the real use counts
    expect(r(['Pak Choi kalt abspülen, dann das Wasser angießen.'])).toEqual([`${id(1)} list`, `${id(3)} list`]);
  });

  it('does not count a tool step as used for "das restliche Wasser"', () => {
    expect(r(['Kartoffeln in Salzwasser kochen.', 'Das restliche Wasser angießen.'])).toEqual([`${id(1)} list`]);
    expect(r(['40 ml Wasser angießen.', 'Kartoffeln in Salzwasser kochen.', 'Das restliche Wasser angießen.'])).toEqual([`${id(1)} rest 60 ml`]);
  });

  it('keeps the water amount for rice, couscous and other grains cooked in measured water', () => {
    const grains = ['200 g Reis', '400 ml Wasser', '1 TL Salz', '150 g Couscous', '500 g Kartoffeln', '200 g Basmatireis'].map((l) => buildIngredient(l, catalog));
    const g = (i: number) => grains[i]!.ingredientId;
    const rg = (step: string) => run([step], 0, grains);
    expect(rg('Reis in Wasser aufkochen und quellen lassen.')).toEqual([`${g(0)} list`, `${g(1)} list`]);
    expect(rg('Reis in Salzwasser 15 Minuten garen.')).toEqual([`${g(0)} list`, `${g(1)} list`, `${g(2)} utility`]);
    expect(rg('Den Basmatireis in kochendem Wasser garen.')).toEqual([`${g(1)} list`, `${g(5)} list`]);
    expect(rg('Couscous mit kochendem Wasser übergießen.')).toEqual([`${g(1)} list`, `${g(3)} list`]);
    expect(rg('Couscous in 300 ml kochendem Wasser quellen lassen.')).toEqual([`${g(1)} step 300 ml`, `${g(3)} list`]);
    expect(rg('Kartoffeln in Salzwasser kochen.')).toEqual([`${g(1)} utility`, `${g(2)} utility`, `${g(4)} list`]);
    // "Kreis" and "Preis" are no rice
    expect(rg('Kartoffeln in Salzwasser kochen und im Kreis rühren.')).toEqual([`${g(1)} utility`, `${g(2)} utility`, `${g(4)} list`]);
    const en = ['200 g rice', '400 ml water', '1 tsp salt', '200 g rice noodles'].map((l) => buildIngredient(l, catalog, { language: 'en' }));
    const e = (i: number) => en[i]!.ingredientId;
    expect(run(['Cook the rice in the water.'], 0, en)).toEqual([`${e(0)} list`, `${e(1)} list`]);
    expect(run(['Cook the rice in boiling salted water.'], 0, en)).toEqual([`${e(0)} list`, `${e(1)} list`, `${e(2)} utility`]);
    // rice noodles are noodles: their water stays a tool
    expect(run(['Cook the rice noodles in boiling water.'], 0, en)).toEqual([`${e(1)} utility`, `${e(3)} list`]);
    expect(rg('Die Reisnudeln in kochendem Wasser garen.').filter((x) => x.startsWith(g(1) ?? '-'))).toEqual([`${g(1)} utility`]);
  });

  it('reads English phrases', () => {
    const en = ['500 g potatoes', '100 ml water', '1 tsp salt', '200 g pak choi'].map((l) => buildIngredient(l, catalog, { language: 'en' }));
    const e = (i: number) => en[i]!.ingredientId;
    const re = (step: string) => run([step], 0, en);
    expect(re('Cook the potatoes in boiling salted water.')).toEqual([`${e(0)} list`, `${e(1)} utility`, `${e(2)} utility`]);
    expect(re('Bring a large pot of salted water to a boil.')).toEqual([`${e(1)} utility`, `${e(2)} utility`]);
    expect(re('Bring water to a boil.')).toEqual([`${e(1)} utility`]);
    expect(re('Rinse the pak choi under cold running water.')).toEqual([`${e(3)} list`]);
    expect(re('Add 50 ml water.')).toEqual([`${e(1)} step 50 ml`]);
  });
});

describe('salt, pepper, oil and water the list lacks (F48)', () => {
  const list = (...lines: string[]) => lines.map((l) => buildIngredient(l, catalog));
  const nuts = list('50 g Nüsse');
  const nut = nuts[0]!.ingredientId;

  it('adds the basic at the end, by name only', () => {
    expect(run(['Gehackte Nüsse und Salz dazugeben.'], 0, nuts)).toEqual([`${nut} list`, 'Salz implied']);
    expect(run(['Mit Salz und Pfeffer abschmecken.'], 0, nuts)).toEqual(['Salz implied', 'Pfeffer implied']);
    expect(run(['Etwas Wasser angießen.'], 0, nuts)).toEqual(['Wasser implied']);
    expect(run(['Das Öl erhitzen und die Nüsse rösten.'], 0, nuts)).toEqual([`${nut} list`, 'Öl implied']);
  });

  it('takes the amount the step names and scales the text with it', () => {
    expect(run(['2 EL Öl erhitzen.'], 0, nuts)).toEqual(['Öl implied 2 EL']);
    expect(run(['100 ml Wasser angießen.'], 0, nuts)).toEqual(['Wasser implied 100 ml']);
    expect(run(['1 TL Salz und 50 g Nüsse dazugeben.'], 0, nuts)).toEqual([`${nut} list`, 'Salz implied 1 TL']);
    const step = '2 EL Öl erhitzen.';
    expect(scaleStepText(step, findStepAmountSpans(step, nuts, lookup), 2, (v) => formatAmount(v))).toBe('4 EL Öl erhitzen.');
  });

  it('means an oil, salt or pepper of the list instead', () => {
    const olive = list('3 EL Olivenöl', '50 g Nüsse');
    expect(run(['Öl erhitzen.'], 0, olive)).toEqual(['olive-oil list']);
    expect(run(['2 EL Öl erhitzen.'], 0, olive)).toEqual(['olive-oil step 2 EL']);
    expect(run(['Etwas Rapsöl und Salz.'], 0, list('2 EL Rapsöl', '1 Prise Meersalz'))).toEqual(['rapeseed-oil some', 'sea-salt list']);
    expect(run(['Mit Pfeffer würzen.'], 0, list('1 TL Pfefferkörner'))).toEqual(['peppercorns list']);
    // two oils, the step names one of them: only that one
    expect(run(['Öl erhitzen.'], 0, list('3 EL Olivenöl', '2 EL Öl'))).toEqual(['sunflower-oil list']);
    // a list line with water or salt stays as before
    expect(run(['Salz dazugeben.'], 0, list('1 Prise Salz'))).toEqual(['salt list']);
  });

  it('uses no amount for water and salt as a tool, and nothing for rinsing water (decision 212)', () => {
    const potatoes = list('500 g Kartoffeln');
    expect(run(['Kartoffeln in Salzwasser kochen.'], 0, potatoes)).toEqual(['potato list', 'Salz implied', 'Wasser implied']);
    expect(run(['Die Kartoffeln unter fließendem Wasser waschen.'], 0, potatoes)).toEqual(['potato list']);
    expect(run(['Kartoffeln in kochendem Wasser garen und mit Salz würzen.'], 0, potatoes)).toEqual(['potato list', 'Salz implied', 'Wasser implied']);
    expect(run(['Reis in Salzwasser garen.'], 0, list('200 g Reis'))).toEqual(['rice list', 'Salz implied', 'Wasser implied']);
  });

  it('ignores compounds and negations', () => {
    const none = list('500 g Kartoffeln', '200 g Schokolade', '1 Bund Minze', '1 Dose Sardinen', '1 Melone');
    for (const step of [
      'Schokolade über dem Wasserbad schmelzen.',
      'Pfefferminze hacken.',
      'Die Salzkartoffeln abgießen.',
      'Ölsardinen abtropfen lassen.',
      'Die Wassermelone würfeln.',
      'Ohne Salz kochen.',
      'Ohne Salz und Pfeffer servieren.',
      'Kein Öl verwenden.',
      'Cayenne-Pfeffer darüberstreuen.',
    ])
      expect(run([step], 0, none).filter((x) => / implied/.test(x)), step).toEqual([]);
  });

  it('splits "Salz und Pfeffer" in one line', () => {
    for (const line of ['Salz und Pfeffer', 'Salz & Pfeffer', 'etwas Salz und Pfeffer']) {
      const sp = list('50 g Nüsse', line);
      expect(run(['Nüsse und Salz dazugeben.'], 0, sp), line).toEqual([`${nut} list`, 'Salz implied']);
      expect(run(['Mit Pfeffer bestreuen.'], 0, sp), line).toEqual(['Pfeffer implied']);
      expect(run(['Mit Salz und Pfeffer abschmecken.'], 0, sp), line).toEqual(['pepper list']);
    }
    // a comma has always worked: "Salz" with the note "Pfeffer"
    expect(run(['Nüsse und Salz dazugeben.'], 0, list('50 g Nüsse', 'Salz, Pfeffer'))).toEqual([`${nut} list`, 'salt list']);
  });

  it('reads English steps and names the basics in the recipe language', () => {
    const en = ['50 g walnuts', '1 red bell pepper'].map((l) => buildIngredient(l, catalog, { language: 'en' }));
    const items = (step: string) =>
      stepIngredientAmounts([step], 0, en, lookup, 'en').items.filter((it) => it.implied).map((it) => `${it.ingredient.name}${it.quantity ? ` ${it.quantity.amount} ${it.quantity.unit}` : ''}`);
    expect(items('Add the walnuts and a pinch of salt.')).toEqual(['salt']);
    expect(items('Heat 2 tbsp oil in a pan.')).toEqual(['oil 2 EL']);
    expect(items('Season with salt and pepper.')).toEqual(['salt', 'pepper']);
    expect(items('Slice the red pepper.')).toEqual([]);
    expect(items('Drizzle with sesame oil.')).toEqual([]);
    expect(items('Rinse under cold running water.')).toEqual([]);
    expect(items('Cook in boiling salted water.')).toEqual(['salt', 'water']);
  });
});

describe('scaleStepText', () => {
  const scale = (step: string, factor: number) => {
    const { spans } = stepIngredientAmounts([step], 0, ings, lookup);
    return scaleStepText(step, spans, factor, formatAmount);
  };

  it('scales only ingredient amounts', () => {
    expect(scale('2 EL Olivenöl erhitzen und 2 Minuten bei 200 °C braten.', 2)).toBe('4 EL Olivenöl erhitzen und 2 Minuten bei 200 °C braten.');
    expect(scale('1–2 EL Olivenöl und 2 Zwiebeln', 1.5)).toBe('1 ½–3 EL Olivenöl und 3 Zwiebeln');
    expect(scale('Die Butter (100 g) schmelzen.', 0.5)).toBe('Die Butter (50 g) schmelzen.');
    expect(scale('2 EL Olivenöl erhitzen.', 1)).toBe('2 EL Olivenöl erhitzen.');
  });
});

describe('numbers after counter words are no amounts (F58)', () => {
  const list = ['25 g Kakaopulver', '30 g Cranberrys', '250 g Mehl', '50 g Butter', '4 Eier', '200 g Zwiebeln', '4 EL Öl'].map((l) => buildIngredient(l, catalog));
  const id = (i: number) => list[i]!.ingredientId;
  const at = (step: string, factor: number) => {
    const { items, spans } = stepIngredientAmounts([step], 0, list, lookup);
    const shown = items.map((it) => {
      const q = it.quantity ?? { amount: it.ingredient.amount ?? 0, unit: it.ingredient.unit };
      return `${id(it.ingredientIndex)} ${it.source} ${tidy(q.amount * factor)}${q.unit ? ` ${q.unit}` : ''}`;
    });
    return { shown, text: scaleStepText(step, spans, factor, formatAmount) };
  };
  const tidy = (n: number) => Number(n.toFixed(4));
  const both = (step: string, one: string[], two: string[], textTwo = step) => {
    expect(at(step, 1), step).toEqual({ shown: one, text: step });
    expect(at(step, 2), step).toEqual({ shown: two, text: textTwo });
  };

  it('keeps the list amount after "Variante", "Teig", "Blech"', () => {
    both('Für Variante 1 Kakaopulver sieben.', [`${id(0)} list 25 g`], [`${id(0)} list 50 g`]);
    both('Für Variante 2 Cranberrys hacken.', [`${id(1)} list 30 g`], [`${id(1)} list 60 g`]);
    both('Teig 2 Mehl zugeben.', [`${id(2)} list 250 g`], [`${id(2)} list 500 g`]);
    both('Für Blech 1 Butter schmelzen.', [`${id(3)} list 50 g`], [`${id(3)} list 100 g`]);
  });

  it('reads plurals, compounds, series, colons and English counter words', () => {
    for (const step of [
      'Für Varianten 1–3 Kakaopulver sieben.',
      'Für Variante 1 und 2 Kakaopulver sieben.',
      'Für Variante 1, 2 und 3 Kakaopulver sieben.',
      'Teigvariante 1 Kakaopulver sieben.',
      'Für Backblech 2 Kakaopulver sieben.',
      'Für Variante 1: Kakaopulver sieben.',
      'Variante 2 - Kakaopulver sieben.',
      'Schicht 2 Kakaopulver darüber sieben.',
      'In Schüssel 1 Kakaopulver sieben.',
      'For variation 1 Kakaopulver sieben.',
      'For layer 2 Kakaopulver sieben.',
    ])
      expect(at(step, 2), step).toEqual({ shown: [`${id(0)} list 50 g`], text: step });
  });

  it('keeps amounts after a counter word: with a unit, after a colon, after an article', () => {
    both('Variante 1: 2 Eier verquirlen.', [`${id(4)} step 2`], [`${id(4)} step 4`], 'Variante 1: 4 Eier verquirlen.');
    both('Für Variante 1 25 g Kakaopulver sieben.', [`${id(0)} list 25 g`], [`${id(0)} list 50 g`], 'Für Variante 1 50 g Kakaopulver sieben.');
    both('In Pfanne 2 EL Öl erhitzen.', [`${id(6)} step 2 EL`], [`${id(6)} step 4 EL`], 'In Pfanne 4 EL Öl erhitzen.');
    both('Für den Teig 2 Eier verquirlen.', [`${id(4)} step 2`], [`${id(4)} step 4`], 'Für den Teig 4 Eier verquirlen.');
  });

  it('keeps amounts after an ingredient and at the start of a sentence', () => {
    both('Von den Eiern 1 Ei trennen.', [`${id(4)} step 1`], [`${id(4)} step 2`], 'Von den Eiern 2 Ei trennen.');
    both('2 Zwiebeln würfeln.', [`${id(5)} step 2`], [`${id(5)} step 4`], '4 Zwiebeln würfeln.');
    both('Zum Schluss 2 Zwiebeln würfeln.', [`${id(5)} step 2`], [`${id(5)} step 4`], 'Zum Schluss 4 Zwiebeln würfeln.');
    both('In den Topf 2 Zwiebeln geben.', [`${id(5)} step 2`], [`${id(5)} step 4`], 'In den Topf 4 Zwiebeln geben.');
  });

  it('uses the general rule for other capitalised words before weighed ingredients', () => {
    both('Für Kuchen 2 Mehl sieben.', [`${id(2)} list 250 g`], [`${id(2)} list 500 g`]);
    // counted ingredients keep the number
    both('Für Kuchen 2 Eier verquirlen.', [`${id(4)} step 2`], [`${id(4)} step 4`], 'Für Kuchen 4 Eier verquirlen.');
  });
});
