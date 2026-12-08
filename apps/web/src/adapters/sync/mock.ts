import {
  SyncError,
  type CommitResult,
  type FileChange,
  type RemoteFileInfo,
  type RemoteSnapshot,
  type SyncAdapter,
} from '@recip/shared';

interface StoredFile {
  data: Uint8Array;
  sha: string;
}

/** FNV-1a 64-bit-ish (two 32-bit lanes) – good enough as a content hash for the mock. */
function hashBytes(data: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (const b of data) {
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ b, 0x811c9dc5) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/**
 * In-memory "data repo" with commits and optimistic concurrency.
 * Several MockSyncAdapters (= devices) can share one MockRemote.
 */
export class MockRemote {
  files = new Map<string, StoredFile>();
  version = '';
  commits: { version: string; message: string; paths: string[] }[] = [];
  private seq = 0;

  readText(path: string): string | undefined {
    const f = this.files.get(path);
    return f && new TextDecoder().decode(f.data);
  }

  snapshot(): RemoteSnapshot {
    const files = new Map<string, RemoteFileInfo>();
    for (const [path, f] of this.files) files.set(path, { path, sha: f.sha, size: f.data.length });
    return { version: this.version, files };
  }

  /** Applies changes unconditionally (also used by tests to simulate another writer). */
  apply(changes: FileChange[], message = 'external'): string {
    for (const ch of changes) {
      if ('delete' in ch) this.files.delete(ch.path);
      else {
        const data = ch.encoding === 'utf-8' ? new TextEncoder().encode(ch.content) : ch.content;
        this.files.set(ch.path, { data: new Uint8Array(data), sha: hashBytes(data) });
      }
    }
    this.version = `v${++this.seq}`;
    this.commits.push({ version: this.version, message, paths: changes.map((c) => c.path) });
    return this.version;
  }

  readBlob(file: RemoteFileInfo): Uint8Array {
    const f = this.files.get(file.path);
    if (!f || f.sha !== file.sha) throw new SyncError('not-found', `missing ${file.path}@${file.sha}`);
    return f.data;
  }
}

/** SyncAdapter on a MockRemote. Can simulate being offline and injected conflicts. */
export class MockSyncAdapter implements SyncAdapter {
  readonly id = 'mock';
  offline = false;
  /** Called right before a commit is applied (e.g. to let "the other phone" commit first). */
  beforeCommit?: () => void | Promise<void>;
  calls = { fetchSnapshot: 0, readText: 0, readBinary: 0, commit: 0 };

  constructor(readonly remote: MockRemote = new MockRemote()) {}

  private check() {
    if (this.offline) throw new SyncError('offline', 'offline');
  }

  async fetchSnapshot(knownVersion?: string): Promise<RemoteSnapshot | 'unchanged'> {
    this.check();
    this.calls.fetchSnapshot++;
    if (knownVersion !== undefined && knownVersion === this.remote.version) return 'unchanged';
    return this.remote.snapshot();
  }

  async readText(file: RemoteFileInfo): Promise<string> {
    this.check();
    this.calls.readText++;
    return new TextDecoder().decode(this.remote.readBlob(file));
  }

  async readBinary(file: RemoteFileInfo): Promise<Uint8Array> {
    this.check();
    this.calls.readBinary++;
    return new Uint8Array(this.remote.readBlob(file));
  }

  async commit(baseVersion: string | undefined, changes: FileChange[], message: string): Promise<CommitResult> {
    this.check();
    this.calls.commit++;
    const hook = this.beforeCommit;
    this.beforeCommit = undefined;
    await hook?.();
    if ((baseVersion ?? '') !== this.remote.version) return { ok: false, reason: 'conflict' };
    return { ok: true, version: this.remote.apply(changes, message) };
  }
}
