import { describe, expect, it } from 'vitest';
import { normalizeTag, normalizeTags } from '../src/domain/tags/normalize';

describe('normalizeTag', () => {
  it('maps English and German variants to one German label', () => {
    for (const t of ['nut free', 'Nut-Free', 'NUTFREE', 'ohne Nüsse', 'Ohne Nuesse', 'nussfrei']) expect(normalizeTag(t)).toBe('Ohne Nüsse');
    expect(normalizeTag('gluten-free')).toBe('Glutenfrei');
    expect(normalizeTag('Quick & Easy')).toBe('Schnell & einfach');
    expect(normalizeTag('schnell und einfach')).toBe('Schnell & einfach');
    expect(normalizeTag('dinner')).toBe('Abendessen');
  });

  it('keeps unknown tags, only trimmed', () => {
    expect(normalizeTag('  Omas  Rezept ')).toBe('Omas Rezept');
  });
});

describe('normalizeTags', () => {
  it('removes duplicates across languages and keeps the order', () => {
    expect(normalizeTags(['vegan', 'nut free', 'Ohne Nüsse', 'Pasta', 'pasta', ' '])).toEqual(['Vegan', 'Ohne Nüsse', 'Pasta']);
  });
});
