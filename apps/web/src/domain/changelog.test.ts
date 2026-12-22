import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { formatChangelogDate, unseenEntries } from './changelog';

const entries = [{ id: 'c' }, { id: 'b' }, { id: 'a' }];

describe('unseenEntries (decision 268)', () => {
  it('shows nothing without a stored value and remembers the newest entry', () => {
    expect(unseenEntries(entries, undefined)).toEqual({ entries: [], remember: 'c' });
  });

  it('shows nothing when the newest entry was already seen', () => {
    expect(unseenEntries(entries, 'c')).toEqual({ entries: [] });
  });

  it('shows the entries newer than the seen one, newest first', () => {
    expect(unseenEntries(entries, 'a')).toEqual({ entries: [{ id: 'c' }, { id: 'b' }], remember: 'c' });
    expect(unseenEntries(entries, 'b')).toEqual({ entries: [{ id: 'c' }], remember: 'c' });
  });

  it('shows nothing for an unknown id and remembers the newest entry', () => {
    expect(unseenEntries(entries, 'zzz')).toEqual({ entries: [], remember: 'c' });
  });

  it('handles an empty list', () => {
    expect(unseenEntries([], undefined)).toEqual({ entries: [] });
  });
});

describe('changelog entries', () => {
  it('have unique ids, ISO dates newest first and two to five points at most', () => {
    const list = t.changelog.entries;
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    for (const e of list) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.items.length).toBeGreaterThan(0);
      expect(e.items.length).toBeLessThanOrEqual(5);
    }
    const dates = list.map((e) => e.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('contain no check or decision numbers and no file names', () => {
    const text = t.changelog.entries.flatMap((e) => [e.title, ...e.items]).join('\n');
    expect(text).not.toMatch(/\bNr\.|\bPR\b|#\d|\bF\d+\b|\.tsx?\b|Paket \d/);
  });
});

describe('formatChangelogDate', () => {
  it('formats ISO dates the German way', () => {
    expect(formatChangelogDate('2026-12-22')).toBe('22.12.2026');
    expect(formatChangelogDate('bald')).toBe('bald');
  });
});
