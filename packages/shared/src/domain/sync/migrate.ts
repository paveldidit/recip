import type { SyncRecord } from '../../models/base';

export type Migrations = Record<number, (record: SyncRecord) => SyncRecord>;

/**
 * Migrates records from schema version `from` to `to` by applying
 * migrations[n] (n → n+1) in order. Missing steps leave records unchanged.
 * Migrations must preserve unknown fields (spread the record).
 */
export function migrateRecords<T extends SyncRecord>(records: readonly T[], from: number, to: number, migrations: Migrations = {}): T[] {
  let out: readonly SyncRecord[] = records;
  for (let v = from; v < to; v++) {
    const step = migrations[v];
    if (step) out = out.map((r) => step(r));
  }
  return out as T[];
}
