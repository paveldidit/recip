import { describe, expect, it } from 'vitest';
import { containsRecipeJson, jsonCandidates, recipeFromChatText } from '../src/domain/import/chat-recipe';
import { groupIngredientLines } from '../src/domain/ingredients/groups';
import { IngredientCatalog, cuisines, draftFromImported, formatAmount, mealTypes, scaleStepText, stepIngredientAmounts, type Ingredient } from '../src';
import base from '../data/ingredients.base.json';

// Self-written answers that imitate what chat apps return for the fixed prompt (decision 223).
// No real chat answers, no third-party recipe texts.

const recipeJson = `{
  "@context": "https://schema.org",
  "@type": "Recipe",
  "name": "Linsensuppe mit Möhren",
  "description": "Eine einfache Suppe für kalte Tage.",
  "recipeYield": 4,
  "prepTime": "PT15M",
  "totalTime": "PT40M",
  "recipeIngredient": [
    "250 g rote Linsen",
    "2 Möhren",
    "1 l Gemüsebrühe",
    "Für die Einlage:",
    "100 g Räuchertofu",
    "1 TL Kreuzkümmel"
  ],
  "recipeInstructions": [
    { "@type": "HowToStep", "text": "Die Möhren schälen und in Würfel schneiden." },
    { "@type": "HowToStep", "text": "Linsen und Möhren in der Brühe 20 Minuten köcheln lassen." },
    { "@type": "HowToStep", "text": "Den Tofu würfeln, mit Kreuzkümmel anbraten und auf die Suppe geben." }
  ],
  "recipeCategory": "Suppe",
  "keywords": "vegan, schnell"
}`;

function expectLentilSoup(text: string) {
  const r = recipeFromChatText(text);
  expect(r).toBeDefined();
  expect(r!.title).toBe('Linsensuppe mit Möhren');
  expect(r!.servings).toBe(4);
  expect(r!.totalTimeMin).toBe(40);
  expect(r!.prepTimeMin).toBe(15);
  expect(r!.ingredients).toEqual([
    { text: '250 g rote Linsen' },
    { text: '2 Möhren' },
    { text: '1 l Gemüsebrühe' },
    { text: '100 g Räuchertofu', group: 'Für die Einlage' },
    { text: '1 TL Kreuzkümmel', group: 'Für die Einlage' },
  ]);
  expect(r!.steps).toHaveLength(3);
  expect(r!.steps[0]).toBe('Die Möhren schälen und in Würfel schneiden.');
  expect(r!.extractor).toBe('ai-chat');
  expect(r!.sourceUrl).toBeUndefined();
  return r!;
}

describe('recipeFromChatText', () => {
  it('reads a clean fenced answer', () => {
    const r = expectLentilSoup('```json\n' + recipeJson + '\n```');
    expect(r.description).toBe('Eine einfache Suppe für kalte Tage.');
    expect(r.categoryHints).toEqual(['Suppe']);
    expect(r.keywords).toEqual(['vegan', 'schnell']);
  });

  it('ignores text before and after the fence', () => {
    expectLentilSoup(`Gern, hier ist das Rezept:\n\n\`\`\`json\n${recipeJson}\n\`\`\`\n\nGuten Appetit und viel Spaß beim Kochen.`);
  });

  it('finds the JSON without a fence', () => {
    expectLentilSoup(`Hier ist das Rezept als JSON: ${recipeJson} Sag Bescheid, wenn du Änderungen willst.`);
  });

  it('tolerates trailing commas and comments', () => {
    const sloppy = recipeJson
      .replace('"1 TL Kreuzkümmel"', '"1 TL Kreuzkümmel", // nach Geschmack')
      .replace('"keywords": "vegan, schnell"', '"keywords": "vegan, schnell",\n  /* optional */');
    expectLentilSoup('```\n' + sloppy + '\n```');
  });

  it('tolerates typographic quotes around keys and values and keeps quotes inside texts', () => {
    const curly = recipeJson
      .replace('"name": "Linsensuppe mit Möhren"', '“name”: “Linsensuppe mit Möhren”')
      .replace('Die Möhren schälen', 'Die Möhren „grob“ schälen');
    const r = recipeFromChatText(curly);
    expect(r?.title).toBe('Linsensuppe mit Möhren');
    expect(r?.steps[0]).toBe('Die Möhren „grob“ schälen und in Würfel schneiden.');
  });

  it('reads a recipe inside @graph', () => {
    expectLentilSoup(`{ "@context": "https://schema.org", "@graph": [ { "@type": "WebPage", "name": "Chat" }, ${recipeJson} ] }`);
  });

  it('accepts instructions as one string, numbered lines or inline numbering', () => {
    const lines = recipeJson.replace(/"recipeInstructions": \[[\s\S]*?\],\n/, '"recipeInstructions": "1. Möhren würfeln.\\n2. Alles 20 Minuten köcheln.\\n3. Tofu anbraten.",\n');
    expect(recipeFromChatText(lines)?.steps).toEqual(['Möhren würfeln.', 'Alles 20 Minuten köcheln.', 'Tofu anbraten.']);
    const inline = recipeJson.replace(/"recipeInstructions": \[[\s\S]*?\],\n/, '"recipeInstructions": "1. Möhren würfeln. 2. Alles 20 Minuten köcheln. 3. Tofu anbraten.",\n');
    expect(recipeFromChatText(inline)?.steps).toEqual(['Möhren würfeln.', 'Alles 20 Minuten köcheln.', 'Tofu anbraten.']);
  });

  it('reads "4 Portionen" as yield', () => {
    const r = recipeFromChatText(recipeJson.replace('"recipeYield": 4', '"recipeYield": "4 Portionen"'));
    expect(r?.servings).toBe(4);
    expect(r?.servingsText).toBe('4 Portionen');
  });

  it('ignores image URLs of the answer and its steps', () => {
    const withImages = recipeJson
      .replace('"recipeYield": 4,', '"recipeYield": 4,\n  "image": "https://example.com/suppe.jpg",')
      .replace('{ "@type": "HowToStep", "text": "Die Möhren', '{ "@type": "HowToStep", "image": "https://example.com/schritt.jpg", "text": "Die Möhren');
    const r = expectLentilSoup(withImages);
    expect(r.imageUrl).toBeUndefined();
    expect(r.stepImages).toBeUndefined();
  });

  it('reads a recipe without @type that has the schema.org fields', () => {
    expectLentilSoup(recipeJson.replace('"@type": "Recipe",', ''));
  });

  it('drops bullets, bold group headers and generic headings', () => {
    expect(
      groupIngredientLines([{ text: 'Zutaten:' }, { text: '- 200 g Mehl' }, { text: '**Für den Belag:**' }, { text: '• 2 Äpfel' }]),
    ).toEqual([{ text: '200 g Mehl' }, { text: '2 Äpfel', group: 'Für den Belag' }]);
  });

  it('returns undefined without recipe JSON', () => {
    expect(recipeFromChatText('Linsensuppe\n\nZutaten\n250 g rote Linsen\n\nZubereitung\n1. Kochen.')).toBeUndefined();
    expect(recipeFromChatText('{ "foo": 1 }')).toBeUndefined();
    expect(recipeFromChatText('')).toBeUndefined();
  });
});

describe('jsonCandidates', () => {
  it('skips brackets in normal text and keeps a cut-off block', () => {
    expect(jsonCandidates('Siehe [1] und { "name": "A"')).toEqual(['{ "name": "A"']);
  });
});

describe('containsRecipeJson', () => {
  it('detects shared text with a recipe', () => {
    expect(containsRecipeJson('```json\n' + recipeJson + '\n```')).toBe(true);
    expect(containsRecipeJson('Schau mal: https://example.com/rezept')).toBe(false);
    expect(containsRecipeJson('{ "@type": "Recipe" }')).toBe(false);
  });
});

describe('times from the chat answer (F50, decision 251)', () => {
  const catalog = new IngredientCatalog(base as Ingredient[]);
  const answer = (times: Record<string, string>) =>
    '```json\n' +
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Bunter Testsalat',
      recipeYield: 2,
      ...times,
      recipeIngredient: ['1 Gurke', '200 g Tomaten', '2 EL Olivenöl'],
      recipeInstructions: [{ '@type': 'HowToStep', text: 'Gurke und Tomaten schneiden und mit dem Olivenöl mischen.' }],
    }) +
    '\n```';
  const draft = (times: Record<string, string>) => draftFromImported(recipeFromChatText(answer(times))!, { catalog, cuisineIds: cuisines.map((c) => c.id) });

  it('reads all three times', () => {
    const r = recipeFromChatText(answer({ prepTime: 'PT20M', cookTime: 'PT25M', totalTime: 'PT1H' }))!;
    expect([r.prepTimeMin, r.cookTimeMin, r.totalTimeMin]).toEqual([20, 25, 60]);
    const d = draft({ prepTime: 'PT20M', cookTime: 'PT25M', totalTime: 'PT1H' });
    expect([d.prepTimeMin, d.totalTimeMin]).toEqual([20, 60]);
  });

  it('reads PT1H30M as 90 minutes', () => {
    expect(draft({ prepTime: 'PT30M', cookTime: 'PT1H', totalTime: 'PT1H30M' }).totalTimeMin).toBe(90);
  });

  it('gives no wrong total time for a salad with PT0M cooking time', () => {
    const r = recipeFromChatText(answer({ prepTime: 'PT15M', cookTime: 'PT0M', totalTime: 'PT15M' }))!;
    expect(r.cookTimeMin).toBeUndefined();
    expect(draft({ prepTime: 'PT15M', cookTime: 'PT0M', totalTime: 'PT15M' }).totalTimeMin).toBe(15);
    // without totalTime: work time plus nothing
    expect(draft({ prepTime: 'PT15M', cookTime: 'PT0M' }).totalTimeMin).toBe(15);
    expect(draft({ prepTime: 'PT0M', cookTime: 'PT0M' }).totalTimeMin).toBeUndefined();
  });
});

/** An answer to the prompt of decision 282, self-written. */
const chatAnswer = (fields: Record<string, unknown>, steps: string[] = ['Alles mischen.']) =>
  '```json\n' +
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    recipeYield: 2,
    ...fields,
    recipeInstructions: steps.map((text) => ({ '@type': 'HowToStep', text })),
  }) +
  '\n```';

describe('meal type and cuisine named by the AI (decision 282)', () => {
  const catalog = new IngredientCatalog(base as Ingredient[]);
  const ctx = { catalog, cuisineIds: cuisines.map((c) => c.id) };
  // nothing to go by, and titles/ingredients that point elsewhere
  const recipes = [
    { name: 'Abendteller', recipeIngredient: ['100 g Reis'] },
    { name: 'Pizza-Kuchen mit Suppe und Salat', recipeIngredient: ['300 g Mehl', '1 Pck. Trockenhefe', '2 EL Pesto'] },
    { name: 'Pad Thai mit Sushi', recipeIngredient: ['2 EL Miso', '100 g Reisnudeln'] },
  ];
  const draft = (fields: Record<string, unknown>) => draftFromImported(recipeFromChatText(chatAnswer(fields))!, ctx);

  it.each(mealTypes.map((m) => [m.label, m.id]))('sets the meal type %s', (label, id) => {
    for (const r of recipes) expect(draft({ ...r, recipeCategory: label }).mealType).toEqual([id]);
  });

  it.each(cuisines.map((c) => [c.label, c.id]))('sets the cuisine %s', (label, id) => {
    for (const r of recipes) expect(draft({ ...r, recipeCuisine: label }).cuisine).toBe(id);
  });

  it('accepts a list with one entry and other upper and lower case', () => {
    const d = draft({ ...recipes[1], recipeCategory: ['beilage'], recipeCuisine: ['SONSTIGE'] });
    expect([d.mealType, d.cuisine]).toEqual([['side'], 'other']);
  });

  it('leaves answers to the old prompt to the classifiers: no label, unknown words or several labels', () => {
    const base = { name: 'Linsensuppe', recipeIngredient: ['250 g rote Linsen'] };
    expect(draft(base).mealType).toEqual(['soup']);
    expect(draft({ ...base, recipeCategory: 'Abendessen', recipeCuisine: 'Hausmannskost' }).mealType).toEqual(['soup']);
    const several = recipeFromChatText(chatAnswer({ ...base, recipeCategory: 'Hauptgericht, Suppe', recipeCuisine: 'Indisch, Asiatisch' }))!;
    expect([several.mealType, several.cuisine]).toEqual([undefined, undefined]);
    expect(draftFromImported(several, ctx).mealType).toEqual(['soup']);
  });

  it('does not set a cuisine the app does not have, and changes nothing for other imports', () => {
    const chat = recipeFromChatText(chatAnswer({ ...recipes[2], recipeCategory: 'Snack', recipeCuisine: 'Deutsch' }))!;
    expect(draftFromImported(chat, { catalog, cuisineIds: ['thai'] }).cuisine).toBe('thai');
    // the same hints from a link or screenshots still only count as hints
    const { cuisine: _c, mealType: _m, ...link } = chat;
    const d = draftFromImported({ ...link, extractor: 'json-ld' }, ctx);
    expect([d.mealType, d.cuisine]).toEqual([['main', 'snack'], 'thai']);
  });
});

describe('amounts in the steps of the AI answer (decision 282)', () => {
  const catalog = new IngredientCatalog(base as Ingredient[]);
  /** Per step: the text for twice the servings and "Dafür brauchst du" ("name source amount unit"). */
  const cook = (recipeIngredient: string[], steps: string[]) => {
    const d = draftFromImported(recipeFromChatText(chatAnswer({ name: 'Testgericht', recipeIngredient }, steps))!, { catalog, cuisineIds: [] });
    return d.steps.map((step, i) => {
      const { items, spans } = stepIngredientAmounts(d.steps, i, d.ingredients, (id) => catalog.get(id), 'de');
      return {
        doubled: scaleStepText(step, spans, 2, (v) => formatAmount(v)),
        needs: items.map((it) => {
          const q: { amount?: number; unit?: string } = it.quantity ?? (it.source === 'list' ? it.ingredient : {});
          return [it.ingredient.name, it.source, q.amount, q.unit].filter((x) => x !== undefined).join(' ');
        }),
      };
    });
  };

  it('simple recipe: whole amounts, all of them scale', () => {
    expect(
      cook(
        ['250 g Spaghetti', '2 EL Olivenöl', '1 Zwiebel', '400 g Tomaten', '1 TL Salz'],
        ['1 Zwiebel würfeln und in 2 EL Olivenöl 5 Minuten anbraten.', '400 g Tomaten und 1 TL Salz dazugeben und 15 Minuten köcheln lassen.'],
      ),
    ).toEqual([
      { doubled: '2 Zwiebel würfeln und in 4 EL Olivenöl 5 Minuten anbraten.', needs: ['Olivenöl list 2 EL', 'Zwiebel list 1'] },
      { doubled: '800 g Tomaten und 2 TL Salz dazugeben und 15 Minuten köcheln lassen.', needs: ['Tomaten list 400 g', 'Salz list 1 TL'] },
    ]);
  });

  it('split ingredient: each step has its part', () => {
    expect(
      cook(
        ['5 EL Olivenöl', '2 Zwiebeln', '300 g Kichererbsen', '120 g Mehl'],
        ['2 Zwiebeln in 2 EL Olivenöl anbraten.', '300 g Kichererbsen mit 100 g Mehl verkneten.', 'Die Bällchen in 20 g Mehl wälzen und in 3 EL Olivenöl braten.'],
      ),
    ).toEqual([
      { doubled: '4 Zwiebeln in 4 EL Olivenöl anbraten.', needs: ['Olivenöl step 2 EL', 'Zwiebeln list 2'] },
      { doubled: '600 g Kichererbsen mit 200 g Mehl verkneten.', needs: ['Kichererbsen list 300 g', 'Mehl step 100 g'] },
      { doubled: 'Die Bällchen in 40 g Mehl wälzen und in 6 EL Olivenöl braten.', needs: ['Olivenöl step 3 EL', 'Mehl step 20 g'] },
    ]);
  });

  it('two ingredient groups with the same oil and salt: each step has those of its group (decision 279)', () => {
    expect(
      cook(
        ['Für das Gemüse:', '2 Paprika', '3 EL Olivenöl', '1 TL Salz', 'Für das Dressing:', '2 EL Olivenöl', '0,5 TL Salz', '3 EL Zitronensaft'],
        [
          '2 Paprika für das Gemüse in Streifen schneiden, mit 3 EL Olivenöl und 1 TL Salz mischen und 25 Minuten rösten.',
          '2 EL Olivenöl, 0,5 TL Salz und 3 EL Zitronensaft für das Dressing verrühren.',
        ],
      ),
    ).toEqual([
      {
        doubled: '4 Paprika für das Gemüse in Streifen schneiden, mit 6 EL Olivenöl und 2 TL Salz mischen und 25 Minuten rösten.',
        needs: ['Paprika list 2', 'Olivenöl list 3 EL', 'Salz list 1 TL'],
      },
      {
        doubled: '4 EL Olivenöl, 1 TL Salz und 6 EL Zitronensaft für das Dressing verrühren.',
        needs: ['Olivenöl list 2 EL', 'Salz list 0.5 TL', 'Zitronensaft list 3 EL'],
      },
    ]);
  });

  it('two ingredient groups with the same amount of sugar: dough and icing', () => {
    expect(
      cook(
        ['Für den Teig:', '250 g Mehl', '100 g Zucker', '2 Eier', 'Für den Guss:', '100 g Zucker', '3 EL Zitronensaft'],
        ['Für den Teig 250 g Mehl, 100 g Zucker und 2 Eier verrühren.', 'Den Teig 40 Minuten backen.', 'Für den Guss 100 g Zucker mit 3 EL Zitronensaft verrühren und auf den Kuchen streichen.'],
      ),
    ).toEqual([
      { doubled: 'Für den Teig 500 g Mehl, 200 g Zucker und 4 Eier verrühren.', needs: ['Mehl list 250 g', 'Zucker list 100 g', 'Eier list 2'] },
      { doubled: 'Den Teig 40 Minuten backen.', needs: [] },
      { doubled: 'Für den Guss 200 g Zucker mit 6 EL Zitronensaft verrühren und auf den Kuchen streichen.', needs: ['Zucker list 100 g', 'Zitronensaft list 3 EL'] },
    ]);
  });

  it('ingredient without an amount: only its name', () => {
    expect(cook(['2 EL Butter', 'Salz', 'Petersilie'], ['2 EL Butter schmelzen.', 'Mit Salz abschmecken und Petersilie darüberstreuen.'])).toEqual([
      { doubled: '4 EL Butter schmelzen.', needs: ['Butter list 2 EL'] },
      { doubled: 'Mit Salz abschmecken und Petersilie darüberstreuen.', needs: ['Salz list', 'Petersilie list'] },
    ]);
  });
});
