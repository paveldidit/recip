import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import chefkoch from './fixtures/chefkoch-style.html?raw';
import worker from '../src/index';
import type { Env } from '../src/env';
import { resetMemoryLimiter } from '../src/lib/rate-limit';

const ENV: Env = { RECIP_KEY: 'secret-key', ALLOWED_ORIGINS: 'https://me.github.io' };
const H = { 'x-recip-key': 'secret-key', 'content-type': 'application/json' };
const call = (path: string, init?: RequestInit, env: Env = ENV) =>
  worker.fetch(new Request('https://worker.test' + path, init), env);
const post = (body: unknown, headers: Record<string, string> = H, env: Env = ENV) =>
  call('/import', { method: 'POST', headers, body: JSON.stringify(body) }, env);

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  resetMemoryLimiter();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const html = (body: string, headers: Record<string, string> = {}) =>
  new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });

describe('health / routing', () => {
  it('GET /health needs no key', async () => {
    const r = await call('/health');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true });
  });
  it('404 for unknown routes', async () => {
    expect((await call('/nope', { headers: H })).status).toBe(404);
  });
  it('/ai/* is not configured', async () => {
    const r = await call('/ai/anything', { headers: H });
    expect(r.status).toBe(501);
    expect(await r.json()).toEqual({ ok: false, error: 'ai-not-configured' });
  });
});

describe('auth', () => {
  it('401 without or with a wrong key', async () => {
    expect((await post({ url: 'https://example.com' }, { 'content-type': 'application/json' })).status).toBe(401);
    expect((await post({ url: 'https://example.com' }, { 'x-recip-key': 'secret-keX' })).status).toBe(401);
    expect((await post({ url: 'https://example.com' }, { 'x-recip-key': 'secret-key-longer' })).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('503 when RECIP_KEY is not configured', async () => {
    const r = await post({ url: 'https://example.com' }, H, {});
    expect(r.status).toBe(503);
    expect(((await r.json()) as { message: string }).message).toContain('RECIP_KEY');
  });
  it('protects /image too', async () => {
    expect((await call('/image?url=https://example.com/a.jpg')).status).toBe(401);
  });
});

describe('CORS', () => {
  it('answers preflight for the allowed origin', async () => {
    const r = await call('/import', { method: 'OPTIONS', headers: { origin: 'https://me.github.io' } });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://me.github.io');
    expect(r.headers.get('access-control-allow-headers')).toContain('x-recip-key');
  });
  it('allows localhost dev origins', async () => {
    const r = await call('/health', { headers: { origin: 'http://localhost:5173' } });
    expect(r.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
  });
  it('rejects other origins', async () => {
    const r = await call('/health', { headers: { origin: 'https://evil.example' } });
    expect(r.status).toBe(403);
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    const p = await call('/import', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } });
    expect(p.status).toBe(403);
  });
  it('adds CORS headers to error responses', async () => {
    const r = await post({ url: 'x' }, { 'x-recip-key': 'bad', origin: 'https://me.github.io' });
    expect(r.status).toBe(401);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://me.github.io');
  });
});

describe('rate limit', () => {
  it('uses the RATE_LIMITER binding and returns 429', async () => {
    const limit = vi.fn().mockResolvedValue({ success: false });
    const r = await post({ url: 'https://example.com' }, H, { ...ENV, RATE_LIMITER: { limit } });
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ ok: false, error: 'rate-limited' });
    expect(limit).toHaveBeenCalledOnce();
    expect(limit.mock.calls[0]![0].key).not.toContain('secret-key');
  });
  it('falls back to an in-memory limiter', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(html('<html></html>')));
    const statuses: number[] = [];
    for (let i = 0; i < 32; i++) statuses.push((await post({ url: 'https://example.com/' })).status);
    expect(statuses.slice(0, 30).every((s) => s !== 429)).toBe(true);
    expect(statuses[30]).toBe(429);
  });
});

describe('POST /import', () => {
  it('imports a recipe', async () => {
    fetchMock.mockResolvedValueOnce(html(chefkoch));
    const r = await post({ url: 'https://www.chefkoch.de/rezepte/1' });
    const body = (await r.json()) as { ok: boolean; recipe: { title: string } };
    expect(r.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.recipe.title).toBe('Linsen-Kürbis-Topf');
    const [calledUrl, init] = fetchMock.mock.calls[0]!;
    expect(calledUrl).toBe('https://www.chefkoch.de/rezepte/1');
    expect((init as RequestInit).headers).toMatchObject({ 'accept-language': 'de,en;q=0.8' });
  });
  it('rejects bad input and blocked hosts without fetching', async () => {
    expect((await post({})).status).toBe(400);
    expect((await call('/import', { method: 'POST', headers: H, body: 'nope' })).status).toBe(400);
    const r = await post({ url: 'http://169.254.169.254/latest/meta-data' });
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ ok: false, error: 'blocked-host' });
    expect((await post({ url: 'ftp://example.com/x' })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('follows redirects manually and re-checks every hop', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'http://192.168.0.10/admin' } }));
    const r = await post({ url: 'https://example.com/short' });
    expect(await r.json()).toMatchObject({ ok: false, error: 'blocked-host' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ redirect: 'manual' });
  });
  it('follows a safe redirect (relative location) and reports the final url', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: '/rezept/final' } }))
      .mockResolvedValueOnce(html(chefkoch));
    const r = await post({ url: 'https://www.chefkoch.de/old' });
    const body = (await r.json()) as { recipe: { sourceUrl: string } };
    expect(body.recipe.sourceUrl).toBe('https://www.chefkoch.de/rezept/final');
  });
  it('gives up after 5 redirects', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response(null, { status: 302, headers: { location: 'https://example.com/loop' } })));
    const r = await post({ url: 'https://example.com/loop' });
    expect(await r.json()).toMatchObject({ ok: false, error: 'fetch-failed' });
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
  it('rejects non-html and oversized pages', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { headers: { 'content-type': 'application/json' } }));
    expect(await (await post({ url: 'https://example.com/a' })).json()).toMatchObject({ error: 'not-html' });
    fetchMock.mockResolvedValueOnce(html('x', { 'content-length': String(6 * 1024 * 1024) }));
    expect(await (await post({ url: 'https://example.com/b' })).json()).toMatchObject({ error: 'fetch-failed' });
  });
  it('returns no-recipe-found and fetch-failed', async () => {
    fetchMock.mockResolvedValueOnce(html('<html><body>nothing</body></html>'));
    expect(await (await post({ url: 'https://example.com/c' })).json()).toMatchObject({ error: 'no-recipe-found' });
    fetchMock.mockResolvedValueOnce(new Response('x', { status: 404 }));
    expect((await post({ url: 'https://example.com/d' })).status).toBe(502);
    fetchMock.mockRejectedValueOnce(new Error('boom'));
    expect((await post({ url: 'https://example.com/e' })).status).toBe(502);
  });
});

describe('GET /image', () => {
  const img = (n: number, type = 'image/jpeg', extra: Record<string, string> = {}) =>
    new Response(new Uint8Array(n), { headers: { 'content-type': type, ...extra } });
  const get = (u: string) => call('/image?url=' + encodeURIComponent(u), { headers: H });

  it('proxies an image', async () => {
    fetchMock.mockResolvedValueOnce(img(100));
    const r = await get('https://img.example.org/a.jpg');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/jpeg');
    expect((await r.arrayBuffer()).byteLength).toBe(100);
  });
  it('rejects non-images and svg', async () => {
    fetchMock.mockResolvedValueOnce(html('<html></html>'));
    expect((await get('https://example.com/page')).status).toBe(422);
    fetchMock.mockResolvedValueOnce(img(10, 'image/svg+xml'));
    expect((await get('https://example.com/a.svg')).status).toBe(422);
  });
  it('enforces the 10 MB cap by header and while streaming', async () => {
    fetchMock.mockResolvedValueOnce(img(10, 'image/png', { 'content-length': String(11 * 1024 * 1024) }));
    expect((await get('https://example.com/big.png')).status).toBe(502);
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent++ >= 12) return c.close();
        c.enqueue(chunk);
      },
    });
    fetchMock.mockResolvedValueOnce(new Response(stream, { headers: { 'content-type': 'image/webp' } }));
    expect((await get('https://example.com/stream.webp')).status).toBe(502);
    expect(sent).toBeLessThan(14);
  });
  it('blocks private targets and missing url', async () => {
    expect((await get('http://localhost/x.png')).status).toBe(403);
    expect((await call('/image', { headers: H })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('POST /inspect', () => {
  const inspect = (body: unknown, headers: Record<string, string> = H) => call('/inspect', { method: 'POST', headers, body: JSON.stringify(body) });

  it('needs the key', async () => {
    expect((await inspect({ url: 'https://example.com' }, { 'content-type': 'application/json' })).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns only the structure of the page, no values', async () => {
    fetchMock.mockResolvedValueOnce(
      html('<html><head><title>Invented Soup</title><script type="application/ld+json">{"@type":"Recipe","name":"Invented Soup","recipeIngredient":["1 l Wasser"]}</script></head><body><p>Secret text</p></body></html>'),
    );
    const r = await inspect({ url: 'https://example.com/r/1' });
    expect(r.status).toBe(200);
    const body = (await r.json()) as { ok: boolean; report: string };
    expect(body.ok).toBe(true);
    expect(body.report).toContain('types: Recipe');
    expect(body.report).toContain('recipeIngredient: array(1) of text');
    expect(body.report).toContain('host example.com');
    expect(body.report).not.toMatch(/Invented|Wasser|Secret/);
  });

  it('keeps the SSRF guard', async () => {
    const r = await inspect({ url: 'http://127.0.0.1/admin' });
    expect(r.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
