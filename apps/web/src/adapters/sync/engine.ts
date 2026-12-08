import {
  maxUpdatedAt,
  mergeRecords,
  migrateRecords,
  parseCollectionFile,
  serializeCollectionFile,
  SyncError,
  type CollectionDescriptor,
  type FileChange,
  type RemoteSnapshot,
  type SyncAdapter,
  type SyncRecord,
} from '@recip/shared';
import type { LocalStore, OutboxItem, SyncMeta } from './local-store';

export type SyncEvent =
  | { type: 'unchanged' }
  | { type: 'pulled'; collection: string; count: number }
  | { type: 'pushed'; paths: string[] }
  | { type: 'migrated'; collection: string; from: number; to: number }
  | { type: 'conflict'; attempt: number };

export interface SyncRunResult {
  /** Remote version after the run. */
  version: string;
  /** Records changed locally (pulled from remote). */
  pulled: number;
  /** Files written to the remote. */
  pushed: string[];
  /** Full snapshot if one was fetched in this run (after the commit it may be outdated by our own commit). */
  snapshot?: RemoteSnapshot;
  unchanged: boolean;
}

export interface SyncEngineOptions {
  adapter: SyncAdapter;
  store: LocalStore;
  /** Registered collections (generic – the engine knows no concrete collection). */
  collections: () => readonly CollectionDescriptor[];
  /** Identifies the remote; when it changes, the next run is a full first sync. */
  remoteKey: string;
  /** Feed remote timestamps into the hybrid clock. */
  observe?: (iso: string | undefined) => void;
  now?: () => Date;
  onEvent?: (e: SyncEvent) => void;
  maxAttempts?: number;
  /** Commit message prefix (device name/id). */
  commitLabel?: string;
}

/**
 * Generic sync engine:
 * snapshot → collections whose remote file changed or that have local changes →
 * read + migrate + merge (LWW per record) → one atomic commit of the changed
 * files → write merged data locally → clear the outbox entries that were sent.
 * Conflicting concurrent commits are retried with a fresh snapshot.
 */
export class SyncEngine {
  constructor(private readonly o: SyncEngineOptions) {}

  async run(): Promise<SyncRunResult> {
    const { adapter, store } = this.o;
    const now = this.o.now ?? (() => new Date());
    const maxAttempts = this.o.maxAttempts ?? 5;
    let meta = await store.getMeta();
    if (!meta || meta.remoteKey !== this.o.remoteKey) meta = { remoteKey: this.o.remoteKey, files: {} };
    const firstSync = meta.version === undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const outbox = await store.readOutbox();
      let snapshot: RemoteSnapshot;
      if (attempt === 1 && !firstSync) {
        const s = await adapter.fetchSnapshot(meta.version);
        if (s === 'unchanged') {
          if (outbox.length === 0) {
            await store.setMeta({ ...meta, lastSyncAt: now().toISOString() });
            this.o.onEvent?.({ type: 'unchanged' });
            return { version: meta.version ?? '', pulled: 0, pushed: [], unchanged: true };
          }
          // Local changes need the file list (shas) → full snapshot.
          snapshot = await this.fullSnapshot();
        } else snapshot = s;
      } else snapshot = await this.fullSnapshot();

      const pendingCollections = new Set(outbox.map((e) => e.collection));
      const known = meta.files;
      const todo = [...this.o.collections()]
        .sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
        .filter((c) => firstSync || pendingCollections.has(c.id) || snapshot.files.get(c.path)?.sha !== known[c.path]);

      const changes: FileChange[] = [];
      const work: { c: CollectionDescriptor; base: SyncRecord[]; merged: SyncRecord[]; sent: OutboxItem[] }[] = [];
      for (const c of todo) {
        const info = snapshot.files.get(c.path);
        let remoteText: string | undefined;
        let remote: SyncRecord[] = [];
        if (info) {
          remoteText = await adapter.readText(info);
          let file;
          try {
            file = parseCollectionFile(remoteText);
          } catch (e) {
            throw new SyncError('unknown', `invalid file ${c.path}`, e);
          }
          if (file.schemaVersion > c.schemaVersion) {
            throw new SyncError('remote-newer-schema', `${c.path}: schema ${file.schemaVersion} > ${c.schemaVersion}`);
          }
          remote = file.records;
          if (file.schemaVersion < c.schemaVersion) {
            remote = migrateRecords(remote, file.schemaVersion, c.schemaVersion, c.migrations);
            this.o.onEvent?.({ type: 'migrated', collection: c.id, from: file.schemaVersion, to: c.schemaVersion });
          }
          this.o.observe?.(maxUpdatedAt(remote));
        }
        const base = await store.readAll(c.id);
        const merged = mergeRecords(base, remote, { now: now() });
        const text = serializeCollectionFile({ schemaVersion: c.schemaVersion, records: merged });
        if (text !== remoteText && (info || merged.length > 0)) changes.push({ path: c.path, content: text, encoding: 'utf-8' });
        work.push({ c, base, merged, sent: outbox.filter((e) => e.collection === c.id) });
      }

      let version = snapshot.version;
      if (changes.length > 0) {
        const res = await adapter.commit(
          snapshot.version || undefined,
          changes,
          `sync: ${changes.map((ch) => ch.path.replace(/^data\/|\.json$/g, '')).join(', ')}${this.o.commitLabel ? ` (${this.o.commitLabel})` : ''}`,
        );
        if (!res.ok) {
          this.o.onEvent?.({ type: 'conflict', attempt });
          continue;
        }
        version = res.version;
      }

      let pulled = 0;
      for (const w of work) {
        const n = await store.applyMerged(w.c.id, w.base, w.merged, w.sent);
        if (n > 0) this.o.onEvent?.({ type: 'pulled', collection: w.c.id, count: n });
        pulled += n;
      }
      const written = new Set(changes.map((ch) => ch.path));
      const files: Record<string, string> = {};
      for (const [path, info] of snapshot.files) if (!written.has(path)) files[path] = info.sha;
      const nextMeta: SyncMeta = { remoteKey: this.o.remoteKey, version, files, lastSyncAt: now().toISOString() };
      await store.setMeta(nextMeta);
      if (changes.length > 0) this.o.onEvent?.({ type: 'pushed', paths: [...written] });
      return { version, pulled, pushed: [...written], snapshot, unchanged: false };
    }
    throw new SyncError('unknown', `commit conflict persisted after ${maxAttempts} attempts`);
  }

  private async fullSnapshot(): Promise<RemoteSnapshot> {
    const s = await this.o.adapter.fetchSnapshot();
    if (s === 'unchanged') throw new SyncError('unknown', 'adapter returned unchanged without known version');
    return s;
  }
}
