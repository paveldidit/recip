import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiRequestError, WorkerAiService } from './worker-ai';

const CFG = { url: 'https://worker.test', key: 'k' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('WorkerAiService', () => {
  it('reports no capabilities without worker config (no request)', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect(await new WorkerAiService(async () => undefined).capabilities()).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it('caches capabilities per config and retries after failures', async () => {
    const f = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(json({ ok: true, capabilities: ['substitutions'] }));
    vi.stubGlobal('fetch', f);
    const s = new WorkerAiService(async () => CFG);
    expect(await s.capabilities()).toEqual([]);
    await Promise.resolve();
    expect(await s.capabilities()).toEqual(['substitutions']);
    expect(await s.capabilities()).toEqual(['substitutions']);
    expect(f).toHaveBeenCalledTimes(2);
    const [url, init] = f.mock.calls[1]!;
    expect(String(url)).toBe('https://worker.test/ai/capabilities');
    expect((init as RequestInit).headers).toMatchObject({ 'x-recip-key': 'k' });
  });

  it('posts to the route and unwraps the result', async () => {
    const f = vi.fn(async () => json({ ok: true, suggestions: ['Joghurt (1:1)'] }));
    vi.stubGlobal('fetch', f);
    const out = await new WorkerAiService(async () => CFG).substitutions('Schmand', 'Gulasch');
    expect(out).toEqual(['Joghurt (1:1)']);
    const [url, init] = (f.mock.calls[0] as unknown as [URL, RequestInit]);
    expect(String(url)).toBe('https://worker.test/ai/substitutions');
    expect(JSON.parse(String(init.body))).toEqual({ ingredient: 'Schmand', recipeTitle: 'Gulasch' });
  });

  it.each([
    [429, { ok: false, error: 'rate-limited' }, 'rate-limited'],
    [422, { ok: false, error: 'ai-refused' }, 'refused'],
    [422, { ok: false, error: 'no-recipe-found' }, 'no-recipe-found'],
    [502, { ok: false, error: 'ai-auth' }, 'unauthorized'],
    [401, { ok: false, error: 'unauthorized' }, 'unauthorized'],
    [501, { ok: false, error: 'ai-not-configured' }, 'not-configured'],
    [500, 'garbage', 'failed'],
  ])('maps HTTP %i to %s', async (status, body, code) => {
    vi.stubGlobal('fetch', vi.fn(async () => json(body, status)));
    await expect(new WorkerAiService(async () => CFG).recipesFromLeftovers(['Feta'])).rejects.toMatchObject({ code });
  });

  it('network errors become "network"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const err = await new WorkerAiService(async () => CFG).fixImport({ title: 'x', ingredients: [], steps: [], extractor: 'ocr' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AiRequestError);
    expect((err as AiRequestError).code).toBe('network');
  });
});
