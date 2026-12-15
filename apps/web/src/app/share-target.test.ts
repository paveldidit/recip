import { describe, expect, it } from 'vitest';
import { shareRoute } from './share-target';
import { takeSharedText } from '../services/shared-files';

// Self-written example (decision 225).
const answer =
  'Hier ist das Rezept:\n```json\n{"@context":"https://schema.org","@type":"Recipe","name":"Linsensuppe mit Möhren","recipeIngredient":["250 g rote Linsen"],"recipeInstructions":[{"@type":"HowToStep","text":"Kochen."}]}\n```';

describe('shareRoute', () => {
  it('opens the chat import for recipe JSON without a link and parks the text', () => {
    expect(shareRoute({ text: answer, files: 0 })).toBe('/import/chat?shared=1');
    expect(takeSharedText()).toBe(answer);
    expect(takeSharedText()).toBeUndefined();
  });

  it('takes a shared picture along as recipe photo', () => {
    expect(shareRoute({ text: answer, files: 1 })).toBe('/import/chat?shared=1&photo=1');
  });

  it('keeps text with a link at the link import', () => {
    expect(shareRoute({ text: `${answer}\nQuelle: https://example.org/rezept`, files: 0 })).toBe(
      `/import/url?url=${encodeURIComponent('https://example.org/rezept')}`,
    );
    expect(shareRoute({ text: 'Schau mal https://example.org/rezept/1', files: 0 })).toMatch(/^\/import\/url\?url=/);
  });

  it('routes pictures and plain text as before', () => {
    expect(shareRoute({ files: 2 })).toBe('/import/screenshot?shared=1');
    expect(shareRoute({ text: 'Nur ein Gruß', files: 0 })).toBe('/import');
  });
});
