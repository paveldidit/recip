import { describe, expect, it } from 'vitest';
import { IngredientCatalog, type Ingredient } from '@recip/shared';
import { importedToText, ingredientsToText, isGroupHeader, textToImportedLines, isValidUrl, parseIngredientText, parseMinutesText, parseServingsText, parseSteps, parseTags } from './recipe-text';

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
    expect(isGroupHeader('Für den Belag')).toBe(true);
    expect(isGroupHeader('Butter für die Form')).toBe(false);
    expect(parseIngredientText('Für den Belag\n200 g Feta', catalog)[0]).toMatchObject({ group: 'Für den Belag', name: 'Feta', amount: 200 });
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
    expect(parseTags('schnell, Pfanne; schnell')).toEqual(['Schnell', 'Pfanne']);
    expect(parseTags('nut free, Ohne Nüsse')).toEqual(['Ohne Nüsse']);
    expect(isValidUrl('https://example.org/a')).toBe(true);
    expect(isValidUrl('example.org')).toBe(false);
  });
});

describe('imported recipe <-> textarea', () => {
  it('round-trips groups', () => {
    const lines = textToImportedLines('Für den Teig:\n250 g Mehl\n\n1 Prise Salz\nFüllung:\n2 Zucchini');
    expect(lines).toEqual([
      { text: '250 g Mehl', group: 'Für den Teig' },
      { text: '1 Prise Salz', group: 'Für den Teig' },
      { text: '2 Zucchini', group: 'Füllung' },
    ]);
    const { ingredientsText, stepsText } = importedToText({ ingredients: lines, steps: ['Kneten.', 'Backen.'] });
    expect(ingredientsText).toBe('Für den Teig:\n250 g Mehl\n1 Prise Salz\nFüllung:\n2 Zucchini');
    expect(stepsText).toBe('Kneten.\n\nBacken.');
  });
  it('does not double a trailing colon in group names', () => {
    expect(importedToText({ ingredients: [{ text: 'Mehl', group: 'Teig:' }], steps: [] }).ingredientsText).toBe('Teig:\nMehl');
  });
});

describe('time and servings fields (U23)', () => {
  it('understands minutes and hours', () => {
    expect(parseMinutesText('')).toBeUndefined();
    expect(parseMinutesText('45')).toBe(45);
    expect(parseMinutesText('45 Min.')).toBe(45);
    expect(parseMinutesText('1 Stunde')).toBe(60);
    expect(parseMinutesText('1,5 h')).toBe(90);
    expect(parseMinutesText('1 Std. 20 Min.')).toBe(80);
    expect(parseMinutesText('1h30')).toBe(90);
    expect(parseMinutesText('ca. 30 min')).toBe(30);
    expect(parseMinutesText('lange')).toBeNull();
  });
  it('takes the number from servings text', () => {
    expect(parseServingsText('12 Stück')).toBe(12);
    expect(parseServingsText('4 Portionen')).toBe(4);
    expect(parseServingsText('4–6')).toBe(4);
    expect(parseServingsText('0')).toBe(0);
    expect(parseServingsText('viele')).toBeNull();
  });
});
