import { describe, expect, it, vi } from 'vitest';
import type { ShoppingRow } from '@recip/shared';
import { applyOptimistic, createSettler, guardTap, isPinnedTicked, isRepeatedTap, pinTicked, pruneOptimistic, pruneRemoved, withoutRemoved } from './settle';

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

describe('rows just deleted (decision 287)', () => {
  const rows = [
    { key: 'a', itemIds: ['1'] },
    { key: 'b', itemIds: ['2', '3'] },
  ] as unknown as ShoppingRow[];

  it('hides a row when all its records are deleted', () => {
    expect(withoutRemoved(rows, new Set())).toBe(rows);
    expect(withoutRemoved(rows, new Set(['1'])).map((r) => r.key)).toEqual(['b']);
    expect(withoutRemoved(rows, new Set(['2'])).map((r) => r.key)).toEqual(['a', 'b']);
  });

  it('recognises the second tap of a double tap by time and place', () => {
    const first = { x: 380, y: 300, at: 1000 };
    expect(isRepeatedTap(null, first)).toBe(false);
    expect(isRepeatedTap(first, { x: 385, y: 304, at: 1200 })).toBe(true);
    expect(isRepeatedTap(first, { x: 380, y: 300, at: 1400 })).toBe(false);
    expect(isRepeatedTap(first, { x: 380, y: 344, at: 1200 })).toBe(false);
  });

  it('forgets a record once the stored rows no longer have it', () => {
    const waiting = new Set(['1']);
    expect(pruneRemoved(waiting, rows)).toBe(waiting);
    expect([...pruneRemoved(new Set(['1', '9']), rows)]).toEqual(['1']);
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

describe('settling ticked rows (decision 233)', () => {
  it('pins ticked records and recognises pinned ticked rows', () => {
    const pinned = pinTicked(new Set(), ['a', 'b']);
    expect([...pinned]).toEqual(['a', 'b']);
    expect(pinTicked(pinned, ['a'])).toBe(pinned);
    expect(isPinnedTicked(row('x', true, ['a']), pinned)).toBe(true);
    expect(isPinnedTicked(row('x', false, ['a']), pinned)).toBe(false);
    expect(isPinnedTicked(row('y', true, ['c']), pinned)).toBe(false);
  });

  it('settles once, 3 s after the last of several quick taps, after the fade', () => {
    vi.useFakeTimers();
    const log: string[] = [];
    const s = createSettler({ leaveMs: 200, onLeave: () => log.push('leave'), onResume: () => log.push('resume'), onSettle: () => log.push('settle') });
    s.tap();
    vi.advanceTimersByTime(1000);
    s.tap();
    vi.advanceTimersByTime(1000);
    s.tap();
    vi.advanceTimersByTime(2999);
    expect(log).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log).toEqual(['leave']);
    vi.advanceTimersByTime(200);
    expect(log).toEqual(['leave', 'settle']);
    vi.useRealTimers();
  });

  it('a tap during the fade resumes and waits again; reduced motion settles at once; dispose stops it', () => {
    vi.useFakeTimers();
    const log: string[] = [];
    const s = createSettler({ leaveMs: 200, onLeave: () => log.push('leave'), onResume: () => log.push('resume'), onSettle: () => log.push('settle') });
    s.tap();
    vi.advanceTimersByTime(3100);
    s.tap();
    expect(log).toEqual(['leave', 'resume']);
    vi.advanceTimersByTime(3200);
    expect(log).toEqual(['leave', 'resume', 'leave', 'settle']);

    const quick: string[] = [];
    const r = createSettler({ leaveMs: 0, onLeave: () => quick.push('leave'), onResume: () => quick.push('resume'), onSettle: () => quick.push('settle') });
    r.tap();
    vi.advanceTimersByTime(3000);
    expect(quick).toEqual(['settle']);
    r.tap();
    r.dispose();
    vi.advanceTimersByTime(5000);
    expect(quick).toEqual(['settle']);
    vi.useRealTimers();
  });
});
