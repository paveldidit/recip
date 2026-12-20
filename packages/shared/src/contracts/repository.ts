import type { SyncRecord } from '../models/base';

export interface Unsubscribe {
  (): void;
}

/**
 * Data access per collection. Hides the storage engine (Dexie) completely.
 * `put`/`remove` stamp updatedAt/updatedBy and register the change for sync.
 */
export interface Repository<T extends SyncRecord> {
  readonly collection: string;
  get(id: string): Promise<T | undefined>;
  /** Several records in one read; missing and deleted ones are left out. */
  getMany(ids: string[]): Promise<T[]>;
  /** All non-deleted records. */
  all(): Promise<T[]>;
  where(field: string, value: string | number): Promise<T[]>;
  /** Creates or updates; returns the stored record. */
  put(record: Omit<T, 'updatedAt' | 'updatedBy'> & Partial<Pick<T, 'updatedAt'>>): Promise<T>;
  putMany(records: (Omit<T, 'updatedAt' | 'updatedBy'> & Partial<Pick<T, 'updatedAt'>>)[]): Promise<T[]>;
  /** Partial update of an existing record. */
  patch(id: string, changes: Partial<T>): Promise<T | undefined>;
  /** Tombstone delete. */
  remove(id: string): Promise<void>;
  removeMany(ids: string[]): Promise<void>;
  count(): Promise<number>;
}
