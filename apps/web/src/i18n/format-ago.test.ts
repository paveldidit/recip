import { describe, expect, it } from 'vitest';
import { formatAgo } from './index';

describe('formatAgo (sync state on "Mehr")', () => {
  const now = Date.parse('2026-12-13T12:00:00Z');
  it('says how long ago, in minutes, hours or as a date', () => {
    expect(formatAgo('2026-12-13T11:59:40Z', now)).toBe('gerade eben');
    expect(formatAgo('2026-12-13T11:55:00Z', now)).toBe('vor 5 Min.');
    expect(formatAgo('2026-12-13T09:30:00Z', now)).toBe('vor 2 Std.');
    expect(formatAgo('2026-12-10T12:00:00Z', now)).toBe('am 10.12.2026');
  });
});
