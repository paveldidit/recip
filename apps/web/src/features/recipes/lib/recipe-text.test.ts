import { describe, expect, it } from 'vitest';
import { IngredientCatalog, type Ingredient } from '@recip/shared';
import { ingredientsToText, isGroupHeader, isValidUrl, parseIngredientText, parseSteps, parseTags } from './recipe-text';

const base: Ingredient[] = [
  { id: 'flour', name: 'Mehl', synonyms: [], category: 'baking', diet: 'vegan', isStaple: true },
  { id: 'zucchini', name: 'Zucchini', synonyms: ['zucchinis'], category: 'vegetables', diet: 'vegan', isStaple: false },
];
const catalog = new IngredientCatalog(base);

describe('recipe text parsing', () => {
  it('detects group headers', () => {
    expect(isGroupHeader('Für den Teig:')).toBe(true);
    expect(isGroupHeader('2 EL Öl:')).toBe(false);
    expect(isGroupHeader('Mehl')).toBe(false);
  });

  it('parses ingredient lines with groups and matches the catalog', () => {
    const r = parseIngredientText('Für den Teig:\n250 g Mehl\n\nFüllung:\n2 Zucchini\n1 Stk Drachenfrucht', catalog);
    expect(r).toHaveLength(3);
    expect(r[0]).toMatchObject({ ingredientId: 'flour', amount: 250, unit: 'g', group: 'Für den Teig' });
    expect(r[1]).toMatchObject({ ingredientId: 'zucchini', group: 'Füllung' });
    expect(r[2]!.ingredientId).toBeUndefined();
  });

  it('round-trips through text', () => {
    const text = 'Teig:\n250 g Mehl\n2 Zucchini';
    const r = parseIngredientText(text, catalog);
    expect(ingredientsToText(r)).toBe('Teig:\n250 g Mehl\n2 Zucchini');
  });

  it('learned synonyms make unmatched lines match', () => {
    const learned = new IngredientCatalog(base, [{ id: 'zucchini', updatedAt: '', addSynonyms: ['gurkenkürbis'] }]);
    expect(parseIngredientText('1 Gurkenkürbis', catalog)[0]!.ingredientId).toBeUndefined();
    expect(parseIngredientText('1 Gurkenkürbis', learned)[0]!.ingredientId).toBe('zucchini');
  });

  it('parses steps by line or by blank-line blocks', () => {
    expect(parseSteps('Eins\nZwei\n')).toEqual(['Eins', 'Zwei']);
    expect(parseSteps('1. Eins\n2) Zwei')).toEqual(['Eins', 'Zwei']);
    expect(parseSteps('Erst das\nund das.\n\nDann das.')).toEqual(['Erst das und das.', 'Dann das.']);
    expect(parseSteps('  ')).toEqual([]);
  });

  it('parses tags and urls', () => {
    expect(parseTags('schnell, Pfanne; schnell')).toEqual(['schnell', 'Pfanne']);
    expect(isValidUrl('https://example.org/a')).toBe(true);
    expect(isValidUrl('example.org')).toBe(false);
  });
});
