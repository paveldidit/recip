import { describe, expect, it } from 'vitest';
import { dayChip, dayLabel, slotOfDay, weekRange } from './labels';

describe('meal plan labels', () => {
  it('names days, weeks and meals', () => {
    expect(dayLabel('2026-12-22')).toBe('Dienstag, 22.12.');
    expect(dayChip('2026-12-27')).toBe('So 27.12.');
    expect(weekRange('2026-12-28')).toBe('28.12. – 3.1.');
    expect(slotOfDay('lunch', '2026-12-21')).toBe('Mittagessen, Montag, 21.12.');
  });
});
