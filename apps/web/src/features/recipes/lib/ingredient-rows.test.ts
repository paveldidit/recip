import { describe, expect, it } from 'vitest';
import { carryOverIngredients, IngredientCatalog, type Ingredient } from '@recip/shared';
import base from '@recip/shared/data/ingredients.base.json';
import {
  appendLine,
  applyManualMatches,
  emptyFields,
  exactCatalogId,
  fieldsToLine,
  groupHeaderLine,
  ingredientRows,
  insertLine,
  lineToFields,
  moveLine,
  removeLine,
  replaceLine,
  sameFields,
} from './ingredient-rows';
import { parseIngredientText } from './recipe-text';

const catalog = new IngredientCatalog(base as Ingredient[]);

// Self-written example lines.
const TEXT = '200 g Champignons\nSalz und Pfeffer\n\nFür die Soße:\n2–3 EL Olivenöl\n½ Zitrone, nur der Saft';

describe('ingredientRows', () => {
  it('has one row per line, group headers as their own rows, and points into the parsed list', () => {
    const rows = ingredientRows(TEXT, catalog);
    expect(rows).toEqual([
      { kind: 'item', line: 0, text: '200 g Champignons', first: 0, count: 1 },
      { kind: 'item', line: 1, text: 'Salz und Pfeffer', first: 1, count: 2 },
      { kind: 'group', line: 3, name: 'Für die Soße' },
      { kind: 'item', line: 4, text: '2–3 EL Olivenöl', first: 3, count: 1 },
      { kind: 'item', line: 5, text: '½ Zitrone, nur der Saft', first: 4, count: 1 },
    ]);
    const parsed = parseIngredientText(TEXT, catalog);
    expect(parsed).toHaveLength(5);
    expect(parsed[3]).toMatchObject({ name: 'Olivenöl', group: 'Für die Soße' });
  });

  it('is empty for an empty text', () => {
    expect(ingredientRows('', catalog)).toEqual([]);
    expect(ingredientRows('\n  \n', catalog)).toEqual([]);
  });
});

describe('fieldsToLine', () => {
  it('writes amount, unit, name, note and optional', () => {
    expect(fieldsToLine({ amount: '250', unit: 'g', name: 'Champignons', note: 'geviertelt', optional: false })).toBe('250 g Champignons, geviertelt');
    expect(fieldsToLine({ amount: '1', unit: 'Prise', name: 'Salz', note: '', optional: true })).toBe('1 Prise Salz (optional)');
  });
  it('uses the plural label of a listed unit', () => {
    expect(fieldsToLine({ ...emptyFields, amount: '2', unit: 'Prise', name: 'Salz' })).toBe('2 Prisen Salz');
    expect(fieldsToLine({ ...emptyFields, amount: '2', unit: 'Stk', name: 'Zwiebeln' })).toBe('2 Stk. Zwiebeln');
  });
  it('keeps fractions and ranges as typed', () => {
    expect(fieldsToLine({ ...emptyFields, amount: '1 ½', unit: 'TL', name: 'Kreuzkümmel' })).toBe('1 ½ TL Kreuzkümmel');
    expect(fieldsToLine({ ...emptyFields, amount: '2–3', unit: 'Zehe', name: 'Knoblauch' })).toBe('2–3 Zehen Knoblauch');
    expect(fieldsToLine({ ...emptyFields, amount: '½', unit: 'Bund', name: 'Petersilie' })).toBe('½ Bund Petersilie');
  });
  it('works without amount and with a free unit', () => {
    expect(fieldsToLine({ ...emptyFields, name: 'Salz', note: 'nach Belieben' })).toBe('Salz, nach Belieben');
    expect(fieldsToLine({ ...emptyFields, amount: '1', unit: 'kleine Schale', name: 'Erdbeeren' })).toBe('1 kleine Schale Erdbeeren');
  });
  it('squashes spaces', () => {
    expect(fieldsToLine({ ...emptyFields, amount: ' 200 ', unit: 'g', name: '  rote   Linsen ' })).toBe('200 g rote Linsen');
  });
});

describe('lineToFields', () => {
  it('reads amount, unit, name and note', () => {
    expect(lineToFields('200 g Champignons, geviertelt')).toEqual({ amount: '200', unit: 'g', name: 'Champignons', note: 'geviertelt', optional: false });
  });
  it('writes fractions and ranges so the parser reads them back', () => {
    expect(lineToFields('1 1/2 TL Kreuzkümmel')).toMatchObject({ amount: '1 ½', unit: 'TL', name: 'Kreuzkümmel' });
    expect(lineToFields('2-3 Zehen Knoblauch')).toMatchObject({ amount: '2–3', unit: 'Zehe', name: 'Knoblauch' });
    expect(lineToFields('1,5 kg Kartoffeln')).toMatchObject({ amount: '1,5', unit: 'kg' });
    expect(lineToFields('1500 g Mehl')).toMatchObject({ amount: '1500', unit: 'g' });
  });
  it('reads a line without amount and an optional one', () => {
    expect(lineToFields('Salz')).toEqual({ ...emptyFields, name: 'Salz' });
    expect(lineToFields('1 Prise Chili (optional)')).toMatchObject({ amount: '1', unit: 'Prise', name: 'Chili', optional: true });
  });

  it.each([
    '200 g Champignons, geviertelt',
    '1 ½ TL Kreuzkümmel',
    '2–3 Zehen Knoblauch',
    '½ Bund Petersilie',
    '2 Prisen Salz',
    '1,5 kg Kartoffeln',
    '1500 g Mehl',
    'Salz, nach belieben',
    '1 Prise Chili (optional)',
    '1 Dose Kichererbsen, 400 g',
  ])('round trip keeps "%s"', (line) => {
    const f = lineToFields(line);
    expect(lineToFields(fieldsToLine(f))).toEqual(f);
  });

  it('opening and closing the sheet changes nothing', () => {
    const f = lineToFields('3 große Kartoffeln');
    expect(sameFields(f, { ...f })).toBe(true);
    expect(sameFields(f, { ...f, amount: '4' })).toBe(false);
  });
});

describe('line operations', () => {
  it('replaces a line', () => {
    expect(replaceLine('a\nb\nc', 1, 'B')).toBe('a\nB\nc');
    expect(replaceLine('a', 5, 'x')).toBe('a');
  });

  it('removes a line and puts it back', () => {
    const r = removeLine(TEXT, 4);
    expect(r.removed).toBe('2–3 EL Olivenöl');
    expect(r.text).not.toContain('Olivenöl');
    expect(insertLine(r.text, 4, r.removed)).toBe(TEXT);
    expect(insertLine('', 0, 'x')).toBe('x');
    expect(insertLine('a', 9, 'x')).toBe('a\nx');
  });

  it('moves a line past empty lines and into the next group', () => {
    const down = moveLine(TEXT, 1, 1);
    expect(down.line).toBe(3);
    expect(down.text.split('\n')).toEqual(['200 g Champignons', 'Für die Soße:', '', 'Salz und Pfeffer', '2–3 EL Olivenöl', '½ Zitrone, nur der Saft']);
    expect(parseIngredientText(down.text, catalog)[1]).toMatchObject({ raw: 'Salz', group: 'Für die Soße' });
    expect(moveLine(down.text, down.line, -1).text).toBe(TEXT);
  });

  it('does not move past the start or the end', () => {
    expect(moveLine(TEXT, 0, -1)).toEqual({ text: TEXT, line: 0 });
    expect(moveLine(TEXT, 5, 1)).toEqual({ text: TEXT, line: 5 });
  });

  it('appends a line and a group header', () => {
    expect(appendLine('a\n\n', 'b')).toBe('a\nb');
    expect(appendLine('', 'b')).toBe('b');
    expect(appendLine('a', groupHeaderLine(' Für den Teig: '))).toBe('a\nFür den Teig:');
  });
});

describe('assignment by hand (decision 230)', () => {
  it('wins over the catalog in this editor session', () => {
    const parsed = parseIngredientText('200 g Champignons\n1 Zwiebel', catalog);
    expect(parsed[0]!.ingredientId).toBe('mushroom');
    const out = applyManualMatches(parsed, new Map([['200 g Champignons', 'oyster-mushroom']]));
    expect(out[0]).toMatchObject({ ingredientId: 'oyster-mushroom', ingredientIdManual: true });
    expect(out[1]).toBe(parsed[1]);
  });

  it('stays after saving while the line is unchanged and goes when it changes', () => {
    const saved = applyManualMatches(parseIngredientText('200 g Champignons', catalog), new Map([['200 g Champignons', 'oyster-mushroom']]));
    const reopened = carryOverIngredients(parseIngredientText('200 g Champignons', catalog), saved);
    expect(reopened[0]).toMatchObject({ ingredientId: 'oyster-mushroom', ingredientIdManual: true });
    const changed = carryOverIngredients(parseIngredientText('250 g Champignons', catalog), saved);
    expect(changed[0]!.ingredientId).toBe('mushroom');
    expect(changed[0]!.ingredientIdManual).toBeUndefined();
  });

  it('knows exact catalog names', () => {
    expect(exactCatalogId('Champignons', catalog)).toBe('mushroom');
    expect(exactCatalogId('Wuselkraut', catalog)).toBeUndefined();
    expect(exactCatalogId('', catalog)).toBeUndefined();
  });
});
