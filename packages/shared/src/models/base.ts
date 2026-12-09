/**
 * Every synced record is independently mergeable (last-write-wins per record).
 * Unknown fields MUST be preserved when reading and writing, so that an older
 * app version never destroys data written by a newer one.
 */
export interface SyncRecord {
  /** UUID or deterministic id (e.g. `${recipeId}:${profileId}` for ratings). */
  id: string;
  /** ISO timestamp from the hybrid clock (never lower than the last seen remote value). */
  updatedAt: string;
  /** deviceId of the last writer – used as tie breaker when updatedAt is equal. */
  updatedBy?: string;
  /** Tombstone. Deleted records are kept for 30 days, then purged. */
  deleted?: boolean;
  // NOTE: no index signature on purpose (it would break Omit<>/Pick<>).
  // Unknown fields are still preserved at runtime: all code copies records
  // with object spread and never rebuilds them field by field.
}

/** File format of every collection file in the data repo. */
export interface CollectionFile<T extends SyncRecord = SyncRecord> {
  schemaVersion: number;
  records: T[];
}

export type Diet = 'vegan' | 'vegetarian' | 'pescatarian' | 'meat';
/** Ordered from least to most strict restriction-breaking: the "strictest" (highest index) wins. */
export const DIET_ORDER: readonly Diet[] = ['vegan', 'vegetarian', 'pescatarian', 'meat'];
export type Temperature = 'hot' | 'cold';
export type Language = 'de' | 'en';
