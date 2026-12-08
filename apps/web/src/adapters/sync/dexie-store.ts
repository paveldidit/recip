import { stableStringify, wins, type SyncRecord } from '@recip/shared';
import { db as globalDb, type RecipDb, type SyncLogEntry } from '../../data/db';
import type { LocalStore, OutboxItem, SyncMeta } from './local-store';

const META_KEY = 'syncMeta';
const LOG_LIMIT = 200;

/** LocalStore on the app's Dexie database (one table per collection + outbox). */
export class DexieLocalStore implements LocalStore {
  /** `getDb` defaults to the app database (live binding, so resetDb() in tests works). */
  constructor(private readonly getDb: () => RecipDb = () => globalDb) {}

  private get db(): RecipDb {
    return this.getDb();
  }

  readAll(collection: string): Promise<SyncRecord[]> {
    return this.db.collection(collection).toArray();
  }

  readOutbox(): Promise<OutboxItem[]> {
    return this.db.outbox.toArray();
  }

  async applyMerged(collection: string, base: readonly SyncRecord[], merged: readonly SyncRecord[], sent: readonly OutboxItem[]): Promise<number> {
    const table = this.db.collection(collection);
    const baseById = new Map(base.map((r) => [r.id, stableStringify(r)]));
    let changed = 0;
    await this.db.transaction('rw', table, this.db.outbox, async () => {
      const mergedIds = new Set(merged.map((r) => r.id));
      const ids = [...new Set([...merged.map((r) => r.id), ...base.map((r) => r.id)])];
      const current = await table.bulkGet(ids);
      const currentById = new Map<string, SyncRecord>();
      current.forEach((r) => r && currentById.set(r.id, r));
      /** true if the user changed the record locally while we were syncing. */
      const touched = (id: string) => {
        const cur = currentById.get(id);
        return (cur ? stableStringify(cur) : undefined) !== baseById.get(id);
      };

      const puts: SyncRecord[] = [];
      for (const m of merged) {
        const cur = currentById.get(m.id);
        if (cur && touched(m.id) && wins(cur, m)) continue; // newer local edit stays (and stays in the outbox)
        if (!cur || stableStringify(cur) !== stableStringify(m)) puts.push(m);
      }
      // Ids that vanished from the merge = purged tombstones.
      const deletes = base.filter((r) => !mergedIds.has(r.id) && !touched(r.id)).map((r) => r.id);
      if (puts.length) await table.bulkPut(puts);
      if (deletes.length) await table.bulkDelete(deletes);
      changed = puts.length + deletes.length;

      const sentKeys = sent.map((e) => e.key);
      const entries = await this.db.outbox.bulkGet(sentKeys);
      const clear = entries
        .filter((e, i): e is OutboxItem => !!e && e.changedAt === sent[i]!.changedAt && !touched(e.recordId))
        .map((e) => e.key);
      if (clear.length) await this.db.outbox.bulkDelete(clear);
    });
    return changed;
  }

  async getMeta(): Promise<SyncMeta | undefined> {
    return (await this.db.kv.get(META_KEY))?.value as SyncMeta | undefined;
  }

  async setMeta(meta: SyncMeta): Promise<void> {
    await this.db.kv.put({ key: META_KEY, value: meta });
  }

  async clearMeta(): Promise<void> {
    await this.db.kv.delete(META_KEY);
  }

  async pendingCount(): Promise<number> {
    return this.db.outbox.count();
  }

  /** Writes records as they are (no re-stamping) + outbox entries – used by backup import. */
  async importRecords(collection: string, records: readonly SyncRecord[]): Promise<void> {
    if (records.length === 0) return;
    const table = this.db.collection(collection);
    const changedAt = new Date().toISOString();
    await this.db.transaction('rw', table, this.db.outbox, async () => {
      await table.bulkPut([...records]);
      await this.db.outbox.bulkPut(records.map((r) => ({ key: `${collection}:${r.id}`, collection, recordId: r.id, changedAt })));
    });
  }

  async log(level: SyncLogEntry['level'], message: string): Promise<void> {
    await this.db.syncLog.add({ at: new Date().toISOString(), level, message });
    const count = await this.db.syncLog.count();
    if (count > LOG_LIMIT) {
      const old = await this.db.syncLog.toCollection().limit(count - LOG_LIMIT).primaryKeys();
      await this.db.syncLog.bulkDelete(old);
    }
  }
}
