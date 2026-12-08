import {
  SyncError,
  type CommitResult,
  type FileChange,
  type RemoteFileInfo,
  type RemoteSnapshot,
  type SyncAdapter,
} from '@recip/shared';

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  /** For tests / GitHub Enterprise. */
  apiBase?: string;
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** Rate-limit errors carry the earliest retry time in `cause`. */
export function retryAtOf(e: unknown): number | undefined {
  if (e instanceof SyncError && e.kind === 'rate-limited') {
    const c = e.cause as { retryAt?: number } | undefined;
    return c?.retryAt;
  }
  return undefined;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const API_VERSION = '2022-11-28';

/**
 * Sync adapter for a private GitHub repository (REST API, fine-grained token
 * with "Contents: read & write" on that repo only).
 *
 * Reading: `GET git/ref/heads/<branch>` with ETag/If-None-Match (304 = unchanged,
 * free w.r.t. the rate limit) → commit → recursive tree for all file shas →
 * blobs (raw) only for files that changed.
 * Writing: Git Data API – tree with base_tree (+ binary blobs), commit, then
 * fast-forward-only ref update. All changes land in ONE atomic commit; a moved
 * branch (422/409) is reported as conflict and the engine re-merges + retries.
 * Empty repos (409 "Git Repository is empty") get their first file through the
 * Contents API, because the Git Data API does not work on empty repos.
 */
export class GitHubSyncAdapter implements SyncAdapter {
  readonly id = 'github';
  private refEtag?: string;
  private refSha?: string;
  private readonly treeOfCommit = new Map<string, string>();
  /** 'empty' = repo without commits, 'missing-branch' = repo has commits but not this branch. */
  private remoteShape: 'normal' | 'empty' | 'missing-branch' = 'normal';

  constructor(
    private readonly cfg: GitHubConfig,
    private readonly fetchFn: FetchFn = (i, init) => fetch(i, init),
  ) {}

  private get repoPath(): string {
    return `/repos/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}`;
  }

  private get branchPath(): string {
    return this.cfg.branch.split('/').map(encodeURIComponent).join('/');
  }

  private async request(
    method: string,
    path: string,
    opts: { body?: unknown; accept?: string; headers?: Record<string, string>; allow?: number[] } = {},
  ): Promise<Response> {
    const url = `${this.cfg.apiBase ?? 'https://api.github.com'}${path}`;
    let res: Response;
    try {
      res = await this.fetchFn(url, {
        method,
        cache: 'no-store',
        headers: {
          Accept: opts.accept ?? 'application/vnd.github+json',
          Authorization: `Bearer ${this.cfg.token}`,
          'X-GitHub-Api-Version': API_VERSION,
          ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...opts.headers,
        },
        ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
      });
    } catch (e) {
      throw new SyncError('offline', 'network error', e);
    }
    if (res.ok || res.status === 304 || opts.allow?.includes(res.status)) return res;
    throw await toSyncError(res);
  }

  private async json<T>(res: Response): Promise<T> {
    return (await res.json()) as T;
  }

  /** Repository info – used by "Verbindung testen". */
  async repoInfo(): Promise<{ private: boolean; defaultBranch: string; canPush?: boolean }> {
    const r = await this.json<{ private: boolean; default_branch: string; permissions?: { push?: boolean } }>(
      await this.request('GET', this.repoPath),
    );
    return { private: r.private, defaultBranch: r.default_branch, ...(r.permissions ? { canPush: !!r.permissions.push } : {}) };
  }

  async fetchSnapshot(knownVersion?: string): Promise<RemoteSnapshot | 'unchanged'> {
    const useEtag = knownVersion !== undefined && this.refEtag !== undefined && this.refSha === knownVersion;
    const res = await this.request('GET', `${this.repoPath}/git/ref/heads/${this.branchPath}`, {
      headers: useEtag ? { 'If-None-Match': this.refEtag! } : {},
      allow: [404, 409],
    });
    if (res.status === 304) return 'unchanged';
    if (res.status === 409 || res.status === 404) {
      if (res.status === 404) await this.repoInfo(); // throws not-found if the repo itself is missing
      this.remoteShape = res.status === 409 ? 'empty' : 'missing-branch';
      this.refEtag = undefined;
      this.refSha = '';
      if (knownVersion === '') return 'unchanged';
      return { version: '', files: new Map() };
    }
    this.remoteShape = 'normal';
    const ref = await this.json<{ object: { sha: string } }>(res);
    const sha = ref.object.sha;
    this.refEtag = res.headers.get('etag') ?? undefined;
    this.refSha = sha;
    if (knownVersion !== undefined && sha === knownVersion) return 'unchanged';
    return { version: sha, files: await this.listFiles(sha) };
  }

  private async treeSha(commitSha: string): Promise<string> {
    const cached = this.treeOfCommit.get(commitSha);
    if (cached) return cached;
    const c = await this.json<{ tree: { sha: string } }>(await this.request('GET', `${this.repoPath}/git/commits/${commitSha}`));
    this.treeOfCommit.set(commitSha, c.tree.sha);
    return c.tree.sha;
  }

  private async listFiles(commitSha: string): Promise<Map<string, RemoteFileInfo>> {
    const tree = await this.json<{ tree: { path: string; type: string; sha: string; size?: number }[]; truncated?: boolean }>(
      await this.request('GET', `${this.repoPath}/git/trees/${await this.treeSha(commitSha)}?recursive=1`),
    );
    const files = new Map<string, RemoteFileInfo>();
    for (const e of tree.tree) {
      if (e.type === 'blob') files.set(e.path, { path: e.path, sha: e.sha, ...(e.size !== undefined ? { size: e.size } : {}) });
    }
    return files;
  }

  private blob(file: RemoteFileInfo): Promise<Response> {
    return this.request('GET', `${this.repoPath}/git/blobs/${file.sha}`, { accept: 'application/vnd.github.raw+json' });
  }

  async readText(file: RemoteFileInfo): Promise<string> {
    return (await this.blob(file)).text();
  }

  async readBinary(file: RemoteFileInfo): Promise<Uint8Array> {
    return new Uint8Array(await (await this.blob(file)).arrayBuffer());
  }

  async commit(baseVersion: string | undefined, changes: FileChange[], message: string): Promise<CommitResult> {
    if (changes.length === 0) return { ok: true, version: baseVersion ?? '' };
    try {
      if (!baseVersion) return await this.commitWithoutBase(changes, message);
      return await this.commitOnto(baseVersion, changes, message);
    } catch (e) {
      // A base commit that vanished (force-push) behaves like a conflict: refetch + merge.
      if (e instanceof SyncError && e.kind === 'not-found' && baseVersion) return { ok: false, reason: 'conflict' };
      throw e;
    }
  }

  private async treeEntries(changes: FileChange[]) {
    const entries: { path: string; mode: '100644'; type: 'blob'; sha?: string | null; content?: string }[] = [];
    for (const ch of changes) {
      if ('delete' in ch) entries.push({ path: ch.path, mode: '100644', type: 'blob', sha: null });
      else if (ch.encoding === 'utf-8') entries.push({ path: ch.path, mode: '100644', type: 'blob', content: ch.content });
      else {
        const b = await this.json<{ sha: string }>(
          await this.request('POST', `${this.repoPath}/git/blobs`, { body: { content: bytesToBase64(ch.content), encoding: 'base64' } }),
        );
        entries.push({ path: ch.path, mode: '100644', type: 'blob', sha: b.sha });
      }
    }
    return entries;
  }

  private async createCommit(tree: unknown[], baseTree: string | undefined, parents: string[], message: string) {
    const t = await this.json<{ sha: string }>(
      await this.request('POST', `${this.repoPath}/git/trees`, { body: { ...(baseTree ? { base_tree: baseTree } : {}), tree } }),
    );
    const c = await this.json<{ sha: string }>(
      await this.request('POST', `${this.repoPath}/git/commits`, { body: { message, tree: t.sha, parents } }),
    );
    this.treeOfCommit.set(c.sha, t.sha);
    return c.sha;
  }

  private async commitOnto(base: string, changes: FileChange[], message: string): Promise<CommitResult> {
    const baseTree = await this.treeSha(base);
    const sha = await this.createCommit(await this.treeEntries(changes), baseTree, [base], message);
    const res = await this.request('PATCH', `${this.repoPath}/git/refs/heads/${this.branchPath}`, {
      body: { sha, force: false },
      allow: [409, 422],
    });
    if (res.status === 409 || res.status === 422) return { ok: false, reason: 'conflict' };
    this.refSha = sha;
    this.refEtag = undefined;
    return { ok: true, version: sha };
  }

  private async commitWithoutBase(changes: FileChange[], message: string): Promise<CommitResult> {
    const writes = changes.filter((c) => !('delete' in c));
    if (writes.length === 0) return { ok: true, version: '' };
    if (this.remoteShape === 'missing-branch') {
      const sha = await this.createCommit(await this.treeEntries(writes), undefined, [], message);
      const res = await this.request('POST', `${this.repoPath}/git/refs`, { body: { ref: `refs/heads/${this.cfg.branch}`, sha }, allow: [409, 422] });
      if (res.status === 409 || res.status === 422) return { ok: false, reason: 'conflict' };
      this.remoteShape = 'normal';
      this.refSha = sha;
      this.refEtag = undefined;
      return { ok: true, version: sha };
    }
    // Empty repository: the Git Data API refuses to work → first file via the Contents API.
    const [first, ...rest] = writes as Exclude<FileChange, { delete: true }>[];
    const bytes = first!.encoding === 'utf-8' ? new TextEncoder().encode(first!.content) : first!.content;
    const res = await this.request('PUT', `${this.repoPath}/contents/${first!.path.split('/').map(encodeURIComponent).join('/')}`, {
      body: { message, content: bytesToBase64(bytes), branch: this.cfg.branch },
      allow: [409, 422],
    });
    if (res.status === 409 || res.status === 422) return { ok: false, reason: 'conflict' };
    const created = await this.json<{ commit: { sha: string; tree?: { sha: string } } }>(res);
    const firstSha = created.commit.sha;
    if (created.commit.tree?.sha) this.treeOfCommit.set(firstSha, created.commit.tree.sha);
    this.remoteShape = 'normal';
    this.refSha = firstSha;
    this.refEtag = undefined;
    if (rest.length === 0) return { ok: true, version: firstSha };
    return this.commitOnto(firstSha, rest, message);
  }
}

async function toSyncError(res: Response): Promise<SyncError> {
  let msg = '';
  try {
    msg = ((await res.clone().json()) as { message?: string }).message ?? '';
  } catch {
    /* body not JSON */
  }
  const text = `HTTP ${res.status}${msg ? `: ${msg}` : ''}`;
  const retryAfter = Number(res.headers.get('retry-after'));
  const reset = Number(res.headers.get('x-ratelimit-reset'));
  const limited =
    res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || retryAfter > 0 || /rate limit/i.test(msg)));
  if (limited) {
    const retryAt = retryAfter > 0 ? Date.now() + retryAfter * 1000 : reset > 0 ? reset * 1000 : Date.now() + 60_000;
    return new SyncError('rate-limited', text, { retryAt });
  }
  if (res.status === 401) return new SyncError('unauthorized', text);
  // 403 without rate limit = token lacks the permission (e.g. read-only token).
  if (res.status === 403) return new SyncError('unauthorized', text);
  if (res.status === 404) return new SyncError('not-found', text);
  return new SyncError('unknown', text);
}
