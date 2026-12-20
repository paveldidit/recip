import type { Repository, SyncRecord } from '@recip/shared';
import { db } from '../data/db';
import { getDeviceId, nowStamp } from '../data/device';

type Listener = (collection: string) => void;
const listeners = new Set<Listener>();

/** Notified after every local write (used by the sync scheduler for the debounced sync). */
export function onLocalChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

type Input<T extends SyncRecord> = Omit<T, 'updatedAt' | 'updatedBy'> & Partial<Pick<T, 'updatedAt'>>;

/**
 * Generic Dexie-backed repository. Every write stamps updatedAt/updatedBy
 * via the hybrid clock and records the change in the sync outbox.
 * Unknown fields of existing records are preserved (patch merges, put replaces
 * only the fields given + keeps unknown fields of the stored record).
 */
export class DexieRepository<T extends SyncRecord> implements Repository<T> {
  constructor(readonly collection: string) {}

  protected get table() {
    return db.collection<T>(this.collection);
  }

  async get(id: string): Promise<T | undefined> {
    const r = await this.table.get(id);
    return r && !r.deleted ? r : undefined;
  }

  /** Several records in one read (bulkGet); missing and deleted ones are left out. */
  async getMany(ids: string[]): Promise<T[]> {
    if (ids.length === 0) return [];
    return (await this.table.bulkGet(ids)).filter((r): r is T => !!r && !r.deleted);
  }

  /** Including tombstones (for sync/debug). */
  async getRaw(id: string): Promise<T | undefined> {
    return this.table.get(id);
  }

  async all(): Promise<T[]> {
    return this.table.filter((r) => !r.deleted).toArray();
  }

  async where(field: string, value: string | number): Promise<T[]> {
    return (await this.table.where(field).equals(value).toArray()).filter((r) => !r.deleted);
  }

  async count(): Promise<number> {
    return this.table.filter((r) => !r.deleted).count();
  }

  private stamp(rec: Input<T>, prev?: T): T {
    const out = { ...(prev ?? {}), ...rec, updatedAt: nowStamp(), updatedBy: getDeviceId() } as T;
    if (!rec.deleted) delete out.deleted;
    return out;
  }

  private async writeAll(records: T[]): Promise<void> {
    const changedAt = new Date().toISOString();
    await db.transaction('rw', this.table, db.outbox, async () => {
      await this.table.bulkPut(records);
      await db.outbox.bulkPut(
        records.map((r) => ({ key: `${this.collection}:${r.id}`, collection: this.collection, recordId: r.id, changedAt })),
      );
    });
    listeners.forEach((l) => l(this.collection));
  }

  async put(record: Input<T>): Promise<T> {
    const prev = await this.table.get(record.id);
    const stamped = this.stamp(record, prev);
    await this.writeAll([stamped]);
    return stamped;
  }

  async putMany(records: Input<T>[]): Promise<T[]> {
    if (records.length === 0) return [];
    const prevs = await this.table.bulkGet(records.map((r) => r.id));
    const stamped = records.map((r, i) => this.stamp(r, prevs[i]));
    await this.writeAll(stamped);
    return stamped;
  }

  async patch(id: string, changes: Partial<T>): Promise<T | undefined> {
    const prev = await this.table.get(id);
    if (!prev) return undefined;
    const stamped = this.stamp({ ...prev, ...changes } as Input<T>, prev);
    await this.writeAll([stamped]);
    return stamped;
  }

  async remove(id: string): Promise<void> {
    await this.removeMany([id]);
  }

  /** Tombstone delete. `mark` adds fields to the tombstones (e.g. which recipe deletion they belong to). */
  async removeMany(ids: string[], mark: Partial<T> = {}): Promise<void> {
    const prevs = (await this.table.bulkGet(ids)).filter((p): p is T => !!p && !p.deleted);
    if (prevs.length === 0) return;
    await this.writeAll(prevs.map((p) => this.stamp({ ...p, ...mark, deleted: true } as Input<T>, p)));
  }

  /** Tombstones (deleted records), still with their content until the sync purges them after 30 days. */
  async deleted(): Promise<T[]> {
    return this.table.filter((r) => !!r.deleted).toArray();
  }

  /** Undoes a delete: the tombstones become normal records again (newer stamp, so this wins in the sync). */
  async restoreMany(ids: string[], changes: Partial<T> = {}): Promise<void> {
    const prevs = (await this.table.bulkGet(ids)).filter((p): p is T => !!p && !!p.deleted);
    if (prevs.length === 0) return;
    await this.writeAll(prevs.map((p) => this.stamp({ ...p, ...changes, deleted: undefined } as Input<T>, p)));
  }

  /** Changes a tombstone without restoring it. */
  async patchDeleted(id: string, changes: Partial<T>): Promise<void> {
    const prev = await this.table.get(id);
    if (!prev?.deleted) return;
    await this.writeAll([this.stamp({ ...prev, ...changes, deleted: true } as Input<T>, prev)]);
  }
}
