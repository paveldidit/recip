import type { SyncRecord } from '@recip/shared';

/** One pending local change (mirror of the Dexie outbox entry). */
export interface OutboxItem {
  key: string;
  collection: string;
  recordId: string;
  changedAt: string;
}

/** What the engine remembers about the remote between runs. */
export interface SyncMeta {
  /** Identifies the remote (e.g. "github:owner/repo#branch"); a change resets the meta. */
  remoteKey: string;
  /** Remote version (commit sha) the local data was last merged with. '' = empty remote. */
  version?: string;
  /** Content hash per file path as of `version` (only for files we did not write ourselves). */
  files: Record<string, string>;
  lastSyncAt?: string;
}

/**
 * Local persistence used by the sync engine. Generic over collections – the
 * engine never knows concrete tables. Implemented on Dexie (DexieLocalStore)
 * and in memory for tests.
 */
export interface LocalStore {
  /** All records of a collection, tombstones included. */
  readAll(collection: string): Promise<SyncRecord[]>;
  readOutbox(): Promise<OutboxItem[]>;
  /**
   * Writes the merge result. `base` are the local records the merge was computed
   * from: records changed locally since then (user edits during the sync) are
   * kept – and keep their outbox entries. Outbox entries in `sent` are removed
   * only if they did not change meanwhile.
   * Returns the number of local records that changed.
   */
  applyMerged(collection: string, base: readonly SyncRecord[], merged: readonly SyncRecord[], sent: readonly OutboxItem[]): Promise<number>;
  getMeta(): Promise<SyncMeta | undefined>;
  setMeta(meta: SyncMeta): Promise<void>;
}
