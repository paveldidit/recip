import { describe, expect, it } from 'vitest';
import { containsRecipeJson, jsonCandidates, recipeFromChatText } from '../src/domain/import/chat-recipe';
import { groupIngredientLines } from '../src/domain/ingredients/groups';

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
