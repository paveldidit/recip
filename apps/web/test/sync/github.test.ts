import { describe, expect, it } from 'vitest';
import { SyncError } from '@recip/shared';
import { GitHubSyncAdapter, retryAtOf, type FetchFn } from '../../src/adapters/sync/github';

interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body?: unknown;
}

type Handler = (call: Call) => Response | Promise<Response>;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

/** Minimal fake GitHub: routes "METHOD /path" → handler, records all calls. */
function fakeGitHub(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  const fetchFn: FetchFn = async (input, init) => {
    const url = new URL(input);
    const path = url.pathname + url.search;
    const call: Call = {
      method: init?.method ?? 'GET',
      path,
      headers: (init?.headers ?? {}) as Record<string, string>,
      ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
    };
    calls.push(call);
    const h = routes[`${call.method} ${path}`];
    if (!h) return json({ message: `no route ${call.method} ${path}` }, 500);
    return h(call);
  };
  return { calls, fetchFn };
}

const cfg = { owner: 'me', repo: 'recip-data', branch: 'main', token: 'test-token' };
const R = '/repos/me/recip-data';

const snapshotRoutes = (commit = 'c1'): Record<string, Handler> => ({
  [`GET ${R}/git/ref/heads/main`]: (c) =>
    c.headers['If-None-Match'] === '"etag-1"' ? new Response(null, { status: 304 }) : json({ object: { sha: commit } }, 200, { etag: '"etag-1"' }),
  [`GET ${R}/git/commits/${commit}`]: () => json({ tree: { sha: 't1' } }),
  [`GET ${R}/git/trees/t1?recursive=1`]: () =>
    json({
      tree: [
        { path: 'data', type: 'tree', sha: 'd' },
        { path: 'data/recipes.json', type: 'blob', sha: 'b-recipes', size: 10 },
        { path: 'images/r1-abc.webp', type: 'blob', sha: 'b-img', size: 1000 },
      ],
    }),
});

describe('GitHubSyncAdapter', () => {
  it('fetches a snapshot (ref → commit → recursive tree) and sends the token', async () => {
    const gh = fakeGitHub(snapshotRoutes());
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    const snap = await a.fetchSnapshot();
    expect(snap).not.toBe('unchanged');
    if (snap === 'unchanged') return;
    expect(snap.version).toBe('c1');
    expect([...snap.files.keys()]).toEqual(['data/recipes.json', 'images/r1-abc.webp']);
    expect(snap.files.get('data/recipes.json')).toEqual({ path: 'data/recipes.json', sha: 'b-recipes', size: 10 });
    expect(gh.calls[0]!.headers.Authorization).toBe('Bearer test-token');
  });

  it('uses If-None-Match and reports 304 as unchanged', async () => {
    const gh = fakeGitHub(snapshotRoutes());
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    await a.fetchSnapshot();
    const n = gh.calls.length;
    expect(await a.fetchSnapshot('c1')).toBe('unchanged');
    expect(gh.calls.length).toBe(n + 1);
    expect(gh.calls[n]!.headers['If-None-Match']).toBe('"etag-1"');
  });

  it('returns unchanged when the ref still points to the known commit (no etag yet)', async () => {
    const gh = fakeGitHub(snapshotRoutes());
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    expect(await a.fetchSnapshot('c1')).toBe('unchanged');
    expect(gh.calls).toHaveLength(1);
  });

  it('reads blobs raw', async () => {
    const gh = fakeGitHub({ [`GET ${R}/git/blobs/b1`]: (c) => new Response(c.headers.Accept === 'application/vnd.github.raw+json' ? 'hello' : 'wrong') });
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    expect(await a.readText({ path: 'x', sha: 'b1' })).toBe('hello');
    expect([...(await a.readBinary({ path: 'x', sha: 'b1' }))]).toEqual([104, 101, 108, 108, 111]);
  });

  it('maps 401 to unauthorized', async () => {
    const gh = fakeGitHub({ [`GET ${R}/git/ref/heads/main`]: () => json({ message: 'Bad credentials' }, 401) });
    const err = await new GitHubSyncAdapter(cfg, gh.fetchFn).fetchSnapshot().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SyncError);
    expect(err).toMatchObject({ kind: 'unauthorized' });
  });

  it('maps rate limiting (403 + remaining 0, 429 + retry-after) and exposes the retry time', async () => {
    const reset = Math.floor(Date.now() / 1000) + 600;
    const gh = fakeGitHub({
      [`GET ${R}/git/ref/heads/main`]: () => json({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) }),
      [`GET ${R}/git/blobs/x`]: () => json({ message: 'slow down' }, 429, { 'retry-after': '30' }),
    });
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    const e1 = await a.fetchSnapshot().catch((e: unknown) => e);
    expect(e1).toMatchObject({ kind: 'rate-limited' });
    expect(retryAtOf(e1)).toBe(reset * 1000);
    const e2 = await a.readText({ path: 'p', sha: 'x' }).catch((e: unknown) => e);
    expect(e2).toMatchObject({ kind: 'rate-limited' });
    expect(retryAtOf(e2)! - Date.now()).toBeGreaterThan(25_000);
  });

  it('maps a missing repo to not-found and network failures to offline', async () => {
    const gh = fakeGitHub({
      [`GET ${R}/git/ref/heads/main`]: () => json({ message: 'Not Found' }, 404),
      [`GET ${R}`]: () => json({ message: 'Not Found' }, 404),
    });
    await expect(new GitHubSyncAdapter(cfg, gh.fetchFn).fetchSnapshot()).rejects.toMatchObject({ kind: 'not-found' });
    const offline = new GitHubSyncAdapter(cfg, async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(offline.fetchSnapshot()).rejects.toMatchObject({ kind: 'offline' });
  });

  it('commits all changes atomically via the Git Data API (fast-forward only)', async () => {
    const gh = fakeGitHub({
      ...snapshotRoutes(),
      [`POST ${R}/git/blobs`]: () => json({ sha: 'blob-bin' }, 201),
      [`POST ${R}/git/trees`]: () => json({ sha: 't2' }, 201),
      [`POST ${R}/git/commits`]: () => json({ sha: 'c2' }, 201),
      [`PATCH ${R}/git/refs/heads/main`]: () => json({ object: { sha: 'c2' } }),
    });
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    await a.fetchSnapshot();
    const res = await a.commit(
      'c1',
      [
        { path: 'data/recipes.json', content: '{"schemaVersion":1,"records":[]}', encoding: 'utf-8' },
        { path: 'images/r1-new.webp', content: new Uint8Array([1, 2, 3]), encoding: 'binary' },
        { path: 'images/r1-abc.webp', delete: true },
      ],
      'sync: recipes',
    );
    expect(res).toEqual({ ok: true, version: 'c2' });
    const blob = gh.calls.find((c) => c.method === 'POST' && c.path.endsWith('/git/blobs'))!;
    expect(blob.body).toEqual({ content: 'AQID', encoding: 'base64' });
    const tree = gh.calls.find((c) => c.path.endsWith('/git/trees'))!;
    expect(tree.body).toEqual({
      base_tree: 't1',
      tree: [
        { path: 'data/recipes.json', mode: '100644', type: 'blob', content: '{"schemaVersion":1,"records":[]}' },
        { path: 'images/r1-new.webp', mode: '100644', type: 'blob', sha: 'blob-bin' },
        { path: 'images/r1-abc.webp', mode: '100644', type: 'blob', sha: null },
      ],
    });
    expect(gh.calls.find((c) => c.path.endsWith('/git/commits'))!.body).toEqual({ message: 'sync: recipes', tree: 't2', parents: ['c1'] });
    expect(gh.calls.find((c) => c.method === 'PATCH')!.body).toEqual({ sha: 'c2', force: false });
  });

  it('reports a rejected ref update (not a fast forward) as conflict', async () => {
    const gh = fakeGitHub({
      ...snapshotRoutes(),
      [`POST ${R}/git/trees`]: () => json({ sha: 't2' }, 201),
      [`POST ${R}/git/commits`]: () => json({ sha: 'c2' }, 201),
      [`PATCH ${R}/git/refs/heads/main`]: () => json({ message: 'Update is not a fast forward' }, 422),
    });
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    await a.fetchSnapshot();
    expect(await a.commit('c1', [{ path: 'data/x.json', content: '{}', encoding: 'utf-8' }], 'm')).toEqual({ ok: false, reason: 'conflict' });
  });

  it('handles an empty repository: first file via Contents API, rest via Git Data API', async () => {
    let created = false;
    const gh = fakeGitHub({
      [`GET ${R}/git/ref/heads/main`]: () => json({ message: 'Git Repository is empty.' }, 409),
      [`PUT ${R}/contents/data/recipes.json`]: () => {
        created = true;
        return json({ commit: { sha: 'c1', tree: { sha: 't1' } } }, 201);
      },
      [`POST ${R}/git/trees`]: () => json({ sha: 't2' }, 201),
      [`POST ${R}/git/commits`]: () => json({ sha: 'c2' }, 201),
      [`PATCH ${R}/git/refs/heads/main`]: () => json({ object: { sha: 'c2' } }),
    });
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    const snap = await a.fetchSnapshot();
    expect(snap).toEqual({ version: '', files: new Map() });
    expect(await a.fetchSnapshot('')).toBe('unchanged');
    const res = await a.commit(
      undefined,
      [
        { path: 'data/recipes.json', content: 'A', encoding: 'utf-8' },
        { path: 'data/notes.json', content: 'B', encoding: 'utf-8' },
      ],
      'first sync',
    );
    expect(created).toBe(true);
    expect(res).toEqual({ ok: true, version: 'c2' });
    const put = gh.calls.find((c) => c.method === 'PUT')!;
    expect(put.body).toEqual({ message: 'first sync', content: btoa('A'), branch: 'main' });
    expect(gh.calls.find((c) => c.path.endsWith('/git/trees'))!.body).toMatchObject({ base_tree: 't1' });
  });

  it('treats an existing file on the empty-repo path as conflict', async () => {
    const gh = fakeGitHub({
      [`GET ${R}/git/ref/heads/main`]: () => json({ message: 'Git Repository is empty.' }, 409),
      [`PUT ${R}/contents/data/recipes.json`]: () => json({ message: '"sha" wasn\'t supplied.' }, 422),
    });
    const a = new GitHubSyncAdapter(cfg, gh.fetchFn);
    await a.fetchSnapshot();
    expect(await a.commit(undefined, [{ path: 'data/recipes.json', content: 'A', encoding: 'utf-8' }], 'm')).toEqual({ ok: false, reason: 'conflict' });
  });
});
