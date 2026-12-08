import { HybridClock, type CollectionDescriptor, type SyncRecord } from '@recip/shared';
import { RecipDb } from '../../src/data/db';
import { collections } from '../../src/data/collections';
import { DexieLocalStore } from '../../src/adapters/sync/dexie-store';
import { SyncEngine, type SyncEngineOptions } from '../../src/adapters/sync/engine';
import { MockRemote, MockSyncAdapter } from '../../src/adapters/sync/mock';

let seq = 0;

/** A simulated phone: own IndexedDB, own clock, own adapter on a shared remote. */
export class Device {
  readonly db: RecipDb;
  readonly store: DexieLocalStore;
  readonly adapter: MockSyncAdapter;
  readonly clock: HybridClock;
  engineOpts: Partial<SyncEngineOptions> = {};

  constructor(
    readonly id: string,
    remote: MockRemote,
    startMs = Date.parse('2026-12-01T10:00:00.000Z'),
    readonly cols: () => readonly CollectionDescriptor[] = () => collections.list(),
  ) {
    this.db = new RecipDb(`device-${id}-${++seq}-${Math.random()}`);
    this.store = new DexieLocalStore(() => this.db);
    this.adapter = new MockSyncAdapter(remote);
    let fake = startMs;
    this.clock = new HybridClock(0, () => (fake += 1000));
  }

  /** Like DexieRepository.put/patch: stamp + spread previous record + outbox. */
  async write<T extends SyncRecord>(collection: string, rec: Partial<T> & { id: string }): Promise<T> {
    const table = this.db.collection<T>(collection);
    const prev = await table.get(rec.id);
    const out = { ...(prev ?? {}), ...rec, updatedAt: this.clock.now(), updatedBy: this.id } as T;
    if (!rec.deleted) delete out.deleted;
    await this.db.transaction('rw', table, this.db.outbox, async () => {
      await table.put(out);
      await this.db.outbox.put({ key: `${collection}:${out.id}`, collection, recordId: out.id, changedAt: new Date().toISOString() });
    });
    return out;
  }

  remove(collection: string, id: string) {
    return this.write(collection, { id, deleted: true });
  }

  engine(extra: Partial<SyncEngineOptions> = {}) {
    return new SyncEngine({
      adapter: this.adapter,
      store: this.store,
      collections: this.cols,
      remoteKey: 'mock:test',
      observe: (iso) => this.clock.observe(iso),
      now: () => new Date('2026-12-01T12:00:00.000Z'),
      ...this.engineOpts,
      ...extra,
    });
  }

  sync(extra: Partial<SyncEngineOptions> = {}) {
    return this.engine(extra).run();
  }

  all<T extends SyncRecord>(collection: string): Promise<T[]> {
    return this.db.collection<T>(collection).orderBy('id').toArray();
  }

  live<T extends SyncRecord>(collection: string): Promise<T[]> {
    return this.all<T>(collection).then((l) => l.filter((r) => !r.deleted));
  }

  outboxSize() {
    return this.db.outbox.count();
  }
}

export function twoDevices() {
  const remote = new MockRemote();
  return { remote, a: new Device('dev-a', remote), b: new Device('dev-b', remote, Date.parse('2026-12-01T10:05:00.000Z')) };
}
