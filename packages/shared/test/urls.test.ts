import { describe, expect, it } from 'vitest';
import { findUrl } from '../src';

describe('findUrl (U13)', () => {
  it('takes the link out of shared text', () => {
    expect(findUrl('Schau mal 😍 https://example.org/rezept/123, lecker!')).toBe('https://example.org/rezept/123');
  });
  it('accepts www. without https, also inside a sentence', () => {
    expect(findUrl('www.example.org/rezept')).toBe('https://www.example.org/rezept');
    expect(findUrl('Hier: www.example.org/a-b?x=1.')).toBe('https://www.example.org/a-b?x=1');
  });
  it('accepts a bare host with path, not plain words', () => {
    expect(findUrl('recip.example.workers.dev')).toBe('https://recip.example.workers.dev');
    expect(findUrl('Kürbissuppe mit Ingwer')).toBeUndefined();
    expect(findUrl('1.5 kg')).toBeUndefined();
  });
});
