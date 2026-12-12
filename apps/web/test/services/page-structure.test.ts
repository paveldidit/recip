import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from '../../src/data/db';
import { setLocal } from '../../src/data/kv';
import { structureFromSource, structureFromUrl } from '../../src/services/page-structure';

const PAGE = '<html><head><script type="application/ld+json">{"@type":"Recipe","name":"Invented Bread","recipeIngredient":["500 g Mehl"]}</script></head><body></body></html>';

beforeEach(async () => {
  await resetDb();
});
afterEach(() => vi.unstubAllGlobals());

describe('page structure (developer tool)', () => {
  it('evaluates pasted source locally and shows no values', () => {
    expect(structureFromSource('  ')).toEqual({ ok: false, error: 'no-input' });
    const r = structureFromSource(PAGE);
    expect(r.ok && r.report).toContain('recipeIngredient: array(1) of text');
    expect(r.ok && r.report).not.toMatch(/Invented|Mehl/);
  });

  it('asks the own worker for a link and reports missing setup', async () => {
    expect(await structureFromUrl('kein Link')).toEqual({ ok: false, error: 'no-input' });
    expect(await structureFromUrl('https://example.org/r/1')).toEqual({ ok: false, error: 'worker-not-configured' });
    await setLocal('worker', { url: 'https://w.example', key: 'k' });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true, report: 'reciP page structure v1' }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await structureFromUrl('Schau mal: https://example.org/r/1')).toEqual({ ok: true, report: 'reciP page structure v1' });
    const [target, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(target)).toBe('https://w.example/inspect');
    expect(JSON.parse(String(init.body))).toEqual({ url: 'https://example.org/r/1' });
    fetchMock.mockResolvedValueOnce(new Response('not found', { status: 404 }));
    expect(await structureFromUrl('https://example.org/r/1')).toEqual({ ok: false, error: 'worker-outdated' });
  });
});
