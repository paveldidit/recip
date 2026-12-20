import { describe, expect, it } from 'vitest';
import { fieldsToChanges, parseAmount, rowLabel, rowToFields } from './item-form';

describe('rowLabel (decision 243)', () => {
  it('puts the quantity first', () => {
    expect(rowLabel({ text: 'große Kartoffeln', amount: 4 })).toEqual({ quantity: '4', text: 'große Kartoffeln' });
    expect(rowLabel({ text: 'Mehl', amount: 500, unit: 'g' })).toEqual({ quantity: '500 g', text: 'Mehl' });
  });
  it('shows a range and nothing without an amount', () => {
    expect(rowLabel({ text: 'Eier', amount: 2, amountMax: 3 }).quantity).toBe('2–3');
    expect(rowLabel({ text: 'Spülmittel' })).toEqual({ quantity: '', text: 'Spülmittel' });
  });
});

describe('item form (decision 242)', () => {
  it('fills the fields from a row', () => {
    expect(rowToFields({ text: 'Zwiebeln', amount: 2 })).toEqual({ amount: '2', unit: '', name: 'Zwiebeln' });
    expect(rowToFields({ text: 'Eier', amount: 2, amountMax: 3 }).amount).toBe('2–3');
    expect(rowToFields({ text: 'Mehl', amount: 1500, unit: 'g' })).toEqual({ amount: '1500', unit: 'g', name: 'Mehl' });
    expect(rowToFields({ text: 'Milch', amount: 0.5, unit: 'l' }).amount).toBe('0,5');
  });
  it('reads amounts and ranges', () => {
    expect(parseAmount('')).toEqual({});
    expect(parseAmount('3')).toEqual({ amount: 3 });
    expect(parseAmount('1,5')).toEqual({ amount: 1.5 });
    expect(parseAmount('½')).toEqual({ amount: 0.5 });
    expect(parseAmount('2–3')).toEqual({ amount: 2, amountMax: 3 });
    expect(parseAmount('2 - 3')).toEqual({ amount: 2, amountMax: 3 });
    expect(parseAmount('viel')).toBeUndefined();
  });
  it('turns the fields into changes', () => {
    expect(fieldsToChanges({ amount: '3', unit: '', name: ' Zwiebeln ' })).toEqual({
      ok: true,
      changes: { text: 'Zwiebeln', amount: 3, amountMax: undefined, unit: undefined },
    });
    expect(fieldsToChanges({ amount: '', unit: 'g', name: 'Mehl' })).toMatchObject({ ok: true, changes: { amount: undefined, unit: 'g' } });
    expect(fieldsToChanges({ amount: '1', unit: 'kleine Dose', name: 'Mais' })).toMatchObject({ ok: true, changes: { unit: 'kleine Dose' } });
  });
  it('rejects an empty name and an unreadable amount', () => {
    expect(fieldsToChanges({ amount: '2', unit: '', name: '  ' })).toEqual({ ok: false, error: 'name' });
    expect(fieldsToChanges({ amount: 'ein paar', unit: '', name: 'Äpfel' })).toEqual({ ok: false, error: 'amount' });
  });
});
