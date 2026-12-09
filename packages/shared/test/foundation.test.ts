import { describe, expect, it } from 'vitest';
import { HybridClock, Registry, brandCss, brand } from '../src';

describe('Registry', () => {
  it('lists by order then registration order and rejects duplicates', () => {
    const r = new Registry<{ id: string; order?: number }>('t');
    r.register({ id: 'b' }).register({ id: 'a', order: 1 }).register({ id: 'c' });
    expect(r.list().map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(() => r.register({ id: 'a' })).toThrow(/duplicate/);
    expect(r.require('c').id).toBe('c');
  });
});

describe('HybridClock', () => {
  it('never goes backwards and respects observed remote timestamps', () => {
    let now = 1000;
    const c = new HybridClock(0, () => now);
    const a = c.now();
    const b = c.now();
    expect(b > a).toBe(true);
    c.observe(new Date(50_000).toISOString());
    now = 2000; // device clock behind
    expect(Date.parse(c.now())).toBeGreaterThan(50_000);
  });
});

describe('brand', () => {
  it('keeps the exact app name and renders tokens', () => {
    expect(brand.name).toBe('reciP');
    expect(brandCss()).toContain('--recip-accent:#3F6B4A');
    expect(brandCss()).toContain('prefers-color-scheme: dark');
  });
});
