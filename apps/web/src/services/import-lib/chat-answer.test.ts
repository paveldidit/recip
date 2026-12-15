import { describe, expect, it } from 'vitest';
import { readChatAnswer } from './chat-answer';

// Self-written answers (decision 223), no real chat answers.

describe('readChatAnswer', () => {
  it('uses the JSON when the answer has it', () => {
    const r = readChatAnswer('```json\n{"@type":"Recipe","name":"Linsensuppe mit Möhren","recipeIngredient":["250 g rote Linsen"],"recipeInstructions":"Kochen."}\n```');
    expect(r.kind).toBe('json');
    if (r.kind === 'json') expect(r.recipe.title).toBe('Linsensuppe mit Möhren');
  });

  it('sorts a markdown answer without JSON into title, ingredients and steps', () => {
    const r = readChatAnswer(
      [
        '## Linsensuppe mit Möhren',
        '',
        '**Zutaten (für 4 Portionen)**',
        '- 250 g rote Linsen',
        '- 2 Möhren',
        '- 1 l Gemüsebrühe',
        '',
        '**Zubereitung**',
        '1. Die Möhren schälen und würfeln.',
        '2. Alles in der Brühe 20 Minuten köcheln lassen.',
      ].join('\n'),
    );
    expect(r.kind).toBe('text');
    if (r.kind !== 'text') return;
    expect(r.recipe.title).toBe('Linsensuppe mit Möhren');
    expect(r.recipe.ingredients.map((i) => i.text)).toEqual(['250 g rote Linsen', '2 Möhren', '1 l Gemüsebrühe']);
    expect(r.recipe.steps).toEqual(['Die Möhren schälen und würfeln.', 'Alles in der Brühe 20 Minuten köcheln lassen.']);
    expect(r.recipe.extractor).toBe('ai-chat');
  });

  it('finds nothing in text without a recipe', () => {
    expect(readChatAnswer('')).toEqual({ kind: 'none' });
    expect(readChatAnswer('Kann ich dir sonst noch helfen?')).toEqual({ kind: 'none' });
  });
});
