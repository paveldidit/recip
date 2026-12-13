import Dexie, { type Table } from 'dexie';
import type { SyncRecord } from '@recip/shared';
import { collections, DB_VERSION } from './collections';

/** Local-only tables (never synced as collections). */
export interface OutboxEntry {
  /** `${collection}:${recordId}` */
  key: string;
  collection: string;
  recordId: string;
  changedAt: string;
}

export interface KvEntry {
  key: string;
  value: unknown;
}

export interface ImageBlobEntry {
  name: string;
  blob: Blob;
  size: number;
  cachedAt: string;
}

export interface ImageQueueEntry {
  name: string;
  op: 'upload' | 'delete';
  queuedAt: string;
  attempts: number;
  lastError?: string;
}

export type ImportJobStatus = 'queued' | 'running' | 'imported' | 'review' | 'duplicate' | 'failed';

export interface ImportJob {
  id: string;
  batchId: string;
  kind: 'url' | 'screenshots';
  url?: string;
  /** Local image blobs for screenshot jobs. */
  images?: Blob[];
  /** Dish photo cut out of one of the screenshots (screenshot jobs). */
  photo?: Blob;
  /** Recognise with the AI instead of on-device OCR (falls back to OCR). */
  useAi?: boolean;
  status: ImportJobStatus;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  recipeId?: string;
  duplicateOf?: string;
  error?: string;
  errorCode?: string;
  title?: string;
}

/**
 * Profile picture of one profile, only on this phone (decision 172).
 * Never in the outbox, the sync or the backup; each phone may hold its own pictures.
 */
export interface ProfileImageEntry {
  profileId: string;
  /** Square, 256 px, WebP (JPEG where the browser can't encode WebP). */
  blob: Blob;
  updatedAt: string;
}

/**
 * A started link or screenshot import, only on this phone (decision 185).
 * One per kind; never in the outbox, the sync or the backup. Removed after 7 days.
 */
export interface ImportDraftEntry {
  kind: 'url' | 'screenshots';
  url?: string;
  /** Picked screenshots in their order. */
  images: Blob[];
  /** 'recognize': the text recognition ran or the assignment was open; it starts again on return. */
  step: 'pick' | 'recognize';
  /** Recipe the import overwrites ("Überschreiben", decision 197). */
  replaceId?: string;
  updatedAt: string;
}

export interface SyncLogEntry {
  id?: number;
  at: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export class RecipDb extends Dexie {
  outbox!: Table<OutboxEntry, string>;
  kv!: Table<KvEntry, string>;
  imageBlobs!: Table<ImageBlobEntry, string>;
  imageQueue!: Table<ImageQueueEntry, string>;
  importJobs!: Table<ImportJob, string>;
  syncLog!: Table<SyncLogEntry, number>;
  profileImages!: Table<ProfileImageEntry, string>;
  importDrafts!: Table<ImportDraftEntry, string>;

  constructor(name = 'recip') {
    super(name);
    const stores: Record<string, string> = {
      outbox: 'key,collection',
      kv: 'key',
      imageBlobs: 'name',
      imageQueue: 'name,queuedAt',
      importJobs: 'id,batchId,status,createdAt',
      syncLog: '++id,at',
      profileImages: 'profileId',
      importDrafts: 'kind',
    };
    for (const c of collections.list()) {
      stores[c.id] = ['id', c.indexes].filter(Boolean).join(',');
    }
    this.version(DB_VERSION).stores(stores);
  }

  collection<T extends SyncRecord>(id: string): Table<T, string> {
    return this.table(id) as Table<T, string>;
  }
}

export let db = new RecipDb();

/** For tests: use a fresh database. */
export function resetDb(name = `recip-test-${Math.random()}`): RecipDb {
  db = new RecipDb(name);
  return db;
}
