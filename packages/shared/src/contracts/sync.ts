import type { SyncRecord } from '../models/base';

/**
 * Description of one synced collection. The sync engine is generic and only
 * knows these descriptors – never a concrete collection.
 */
export interface CollectionDescriptor<T extends SyncRecord = SyncRecord> {
  /** Collection name, also the local table name, e.g. "recipes". */
  id: string;
  /** Path of the JSON file in the data repo, e.g. "data/recipes.json". */
  path: string;
  /** Current schema version written by this app version. */
  schemaVersion: number;
  /**
   * migrations[n] migrates a record from version n to n+1.
   * Must preserve unknown fields.
   */
  migrations?: Record<number, (record: SyncRecord) => SyncRecord>;
  /** Extra Dexie index spec (after the primary key "id"), e.g. "recipeId,updatedAt". */
  indexes?: string;
  /** Sync priority (lower first). Shopping list first, recipes later. */
  order?: number;
  /** Type marker only. */
  readonly __type?: T;
}

/** A remote file as seen in a snapshot. */
export interface RemoteFileInfo {
  path: string;
  /** Content hash / blob sha / revision. */
  sha: string;
  size?: number;
}

/** State of the remote storage at one point in time. */
export interface RemoteSnapshot {
  /** Opaque version token (commit sha for GitHub). */
  version: string;
  files: Map<string, RemoteFileInfo>;
}

export type FileChange =
  | { path: string; content: string; encoding: 'utf-8' }
  | { path: string; content: Uint8Array; encoding: 'binary' }
  | { path: string; delete: true };

export type CommitResult = { ok: true; version: string } | { ok: false; reason: 'conflict' };

export type SyncErrorKind =
  | 'unauthorized'
  | 'not-found'
  | 'rate-limited'
  | 'offline'
  | 'remote-newer-schema'
  | 'unknown';

export class SyncError extends Error {
  constructor(
    readonly kind: SyncErrorKind,
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'SyncError';
  }
}

/**
 * Storage backend for synchronisation (GitHub repo, later Dropbox, Drive, Supabase ...).
 * It is a dumb file store with optimistic concurrency; merging happens in the engine.
 */
export interface SyncAdapter {
  readonly id: string;
  /**
   * Returns the current snapshot, or 'unchanged' if it equals `knownVersion`
   * (implementations should use cheap conditional requests).
   */
  fetchSnapshot(knownVersion?: string): Promise<RemoteSnapshot | 'unchanged'>;
  readText(file: RemoteFileInfo): Promise<string>;
  readBinary(file: RemoteFileInfo): Promise<Uint8Array>;
  /**
   * Atomically applies all changes on top of `baseVersion`.
   * Returns { ok:false, reason:'conflict' } if the remote moved meanwhile.
   */
  commit(baseVersion: string | undefined, changes: FileChange[], message: string): Promise<CommitResult>;
}

export type SyncState =
  | { status: 'disabled' }
  | { status: 'idle'; lastSyncAt?: string; pending: number }
  | { status: 'syncing'; pending: number }
  | { status: 'offline'; pending: number }
  | { status: 'error'; kind: SyncErrorKind; message: string; pending: number };
