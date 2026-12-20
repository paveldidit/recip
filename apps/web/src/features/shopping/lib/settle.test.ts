import { describe, expect, it } from 'vitest';
import type { ShoppingRow } from '@recip/shared';
import { applyOptimistic, guardTap, pruneOptimistic } from './settle';

const row = (key: string, checked = false, itemIds = [key]): ShoppingRow => ({ key, text: key, itemIds, recipeIds: [], checked });

describe('optimistic ticks', () => {
  it('shows the optimistic value instead of the stored one', () => {
    const rows = [row('milk'), row('flour')];
    const shown = applyOptimistic(rows, new Map([['milk', true]]));
    expect(shown.map((r) => r.checked)).toEqual([true, false]);
    expect(shown[1]).toBe(rows[1]);
  });

  it('keeps the map while the stored state has not caught up', () => {
    const m = new Map([['milk', true]]);
    expect(pruneOptimistic(m, [row('milk')])).toBe(m);
  });

  it('drops a value once the row key is gone (stored toggle) or the row has the value', () => {
    const m = new Map([
      ['milk', true],
      ['flour', true],
      ['soap', false],
    ]);
    const next = pruneOptimistic(m, [row('milk|1'), row('flour', true), row('soap', true)]);
    expect([...next.entries()]).toEqual([['soap', false]]);
  });
});

describe('guardTap', () => {
  it('ignores a second tap on the same records within the window', () => {
    const taps = new Map<string, number>();
    expect(guardTap(taps, ['a', 'b'], 1000)).toBe(false);
    expect(guardTap(taps, ['b'], 1200)).toBe(true);
    expect(guardTap(taps, ['c'], 1200)).toBe(false);
    expect(guardTap(taps, ['a'], 1400)).toBe(false);
  });
});
