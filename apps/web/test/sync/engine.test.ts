import { describe, expect, it } from 'vitest';
import { parseCollectionFile, serializeCollectionFile, SyncError, type CollectionDescriptor, type ShoppingItem, type SyncRecord } from '@recip/shared';
import { Device, twoDevices } from './helpers';
import { MockRemote } from '../../src/adapters/sync/mock';

interface Rec extends SyncRecord {
  text?: string;
  checked?: boolean;
}

describe('sync engine – two devices', () => {
  it('offline edits on both devices converge to identical state', async () => {
    const { a, b } = twoDevices();
    await a.write<Rec>('recipes', { id: 'r1', text: 'Pasta' });
    await a.sync();
    await b.sync();
    expect(await b.live('recipes')).toHaveLength(1);

    // both offline
    a.adapter.offline = true;
    b.adapter.offline = true;
    await a.write<Rec>('recipes', { id: 'r1', text: 'Pasta (A)' });
    await a.write<Rec>('recipes', { id: 'r2', text: 'Suppe' });
    await b.write<Rec>('recipes', { id: 'r3', text: 'Salat' });
    await b.write<Rec>('notes', { id: 'n1', text: 'lecker' });
    await b.remove('recipes', 'r1'); // later than A's edit (B's clock is ahead after observing)
    await expect(a.sync()).rejects.toMatchObject({ kind: 'offline' });

    a.adapter.offline = false;
    b.adapter.offline = false;
    await a.sync();
    await b.sync();
    await a.sync();

    for (const col of ['recipes', 'notes']) {
      expect(await a.all(col)).toEqual(await b.all(col));
    }
    expect((await a.live<Rec>('recipes')).map((r) => r.id).sort()).toEqual(['r2', 'r3']);
    expect(await a.outboxSize()).toBe(0);
    expect(await b.outboxSize()).toBe(0);
  });

  it('both devices check off different shopping items offline → all checked on both', async () => {
    const { a, b } = twoDevices();
    for (const [id, text] of [['s1', 'Milch'], ['s2', 'Brot'], ['s3', 'Äpfel'], ['s4', 'Reis']] as const) {
      await a.write<ShoppingItem>('shopping', { id, text, checked: false });
    }
    await a.sync();
    await b.sync();

    a.adapter.offline = true;
    b.adapter.offline = true;
    await a.write<ShoppingItem>('shopping', { id: 's1', checked: true });
    await a.write<ShoppingItem>('shopping', { id: 's2', checked: true });
    await b.write<ShoppingItem>('shopping', { id: 's3', checked: true });
    await b.write<ShoppingItem>('shopping', { id: 's4', checked: true });

    a.adapter.offline = false;
    b.adapter.offline = false;
    await b.sync();
    await a.sync();
    await b.sync();

    for (const d of [a, b]) {
      const items = await d.live<ShoppingItem>('shopping');
      expect(items.map((i) => [i.id, i.text, i.checked])).toEqual([
        ['s1', 'Milch', true],
        ['s2', 'Brot', true],
        ['s3', 'Äpfel', true],
        ['s4', 'Reis', true],
      ]);
    }
  });

  it('retries after a concurrent commit (conflict) and keeps both changes', async () => {
    const { remote, a, b } = twoDevices();
    await a.write<Rec>('recipes', { id: 'base', text: 'x' });
    await a.sync();
    await b.sync();

    await a.write<Rec>('recipes', { id: 'fromA', text: 'A' });
    await b.write<Rec>('recipes', { id: 'fromB', text: 'B' });
    const events: string[] = [];
    // While A is about to commit, B commits first → A's ref update conflicts.
    a.adapter.beforeCommit = async () => {
      await b.sync();
    };
    const res = await a.sync({ onEvent: (e) => events.push(e.type) });
    expect(events).toContain('conflict');
    expect(res.pushed).toEqual(['data/recipes.json']);
    const remoteIds = parseCollectionFile(remote.readText('data/recipes.json')!).records.map((r) => r.id);
    expect(remoteIds).toEqual(['base', 'fromA', 'fromB']);
    await b.sync();
    expect(await a.all('recipes')).toEqual(await b.all('recipes'));
  });

  it('gives up after max attempts with a clear error', async () => {
    const { remote, a } = twoDevices();
    await a.write<Rec>('recipes', { id: 'r', text: 'x' });
    const bump = () => {
      remote.apply([{ path: 'other.txt', content: String(Math.random()), encoding: 'utf-8' }]);
      a.adapter.beforeCommit = bump;
    };
    a.adapter.beforeCommit = bump;
    await expect(a.sync({ maxAttempts: 3 })).rejects.toBeInstanceOf(SyncError);
    expect(await a.outboxSize()).toBe(1);
  });

  it('does not read or write anything when nothing changed (unchanged path)', async () => {
    const { remote, a } = twoDevices();
    await a.write<Rec>('recipes', { id: 'r', text: 'x' });
    await a.sync();
    const commits = remote.commits.length;
    a.adapter.calls.readText = 0;
    const res = await a.sync();
    expect(res.unchanged).toBe(true);
    expect(a.adapter.calls.readText).toBe(0);
    expect(remote.commits.length).toBe(commits);
  });

  it('commits only changed files, all in one commit', async () => {
    const { remote, a } = twoDevices();
    await a.write<Rec>('recipes', { id: 'r', text: 'x' });
    await a.write<Rec>('shopping', { id: 's', text: 'Milch' });
    await a.write<Rec>('notes', { id: 'n', text: 'hi' });
    await a.sync();
    expect(remote.commits).toHaveLength(1);
    expect(remote.commits[0]!.paths.sort()).toEqual(['data/notes.json', 'data/recipes.json', 'data/shopping.json']);
    // Touch a record without changing content (same text, new stamp) → file changes (updatedAt) – but other files untouched.
    await a.write<Rec>('notes', { id: 'n', text: 'hi2' });
    await a.sync();
    expect(remote.commits[1]!.paths).toEqual(['data/notes.json']);
  });

  it('keeps an edit made while the sync was running (outbox survives)', async () => {
    const { remote, a } = twoDevices();
    await a.write<Rec>('shopping', { id: 's', text: 'Milch', checked: false });
    a.adapter.beforeCommit = () => {
      void a.write<Rec>('shopping', { id: 's', checked: true });
    };
    await a.sync();
    await new Promise((r) => setTimeout(r, 10));
    expect((await a.live<Rec>('shopping'))[0]!.checked).toBe(true);
    expect(await a.outboxSize()).toBe(1);
    await a.sync();
    expect(await a.outboxSize()).toBe(0);
    expect(parseCollectionFile(remote.readText('data/shopping.json')!).records[0]).toMatchObject({ checked: true });
  });

  it('preserves unknown fields written by a newer app version', async () => {
    const { remote, a } = twoDevices();
    remote.apply([
      {
        path: 'data/recipes.json',
        content: serializeCollectionFile({
          schemaVersion: 1,
          records: [{ id: 'r', updatedAt: '2026-11-01T00:00:00.000Z', updatedBy: 'x', text: 'alt', futureField: { a: [1] } } as SyncRecord],
        }),
        encoding: 'utf-8',
      },
    ]);
    await a.sync();
    await a.write<Rec>('recipes', { id: 'r', text: 'neu' });
    await a.sync();
    const rec = parseCollectionFile(remote.readText('data/recipes.json')!).records[0] as Rec & { futureField?: unknown };
    expect(rec.text).toBe('neu');
    expect(rec.futureField).toEqual({ a: [1] });
  });

  it('refuses to write when the remote has a newer schema version', async () => {
    const { remote, a } = twoDevices();
    remote.apply([{ path: 'data/shopping.json', content: '{"schemaVersion":99,"records":[]}', encoding: 'utf-8' }]);
    await a.write<Rec>('shopping', { id: 's', text: 'Milch' });
    const commits = remote.commits.length;
    await expect(a.sync()).rejects.toMatchObject({ kind: 'remote-newer-schema' });
    expect(remote.commits.length).toBe(commits);
    expect(remote.readText('data/shopping.json')).toBe('{"schemaVersion":99,"records":[]}');
    expect(await a.outboxSize()).toBe(1);
  });

  it('runs migrations on older remote files and writes the new schema version', async () => {
    const remote = new MockRemote();
    const cols: CollectionDescriptor[] = [
      {
        id: 'recipes',
        path: 'data/recipes.json',
        schemaVersion: 3,
        migrations: {
          1: (r) => ({ ...r, title: (r as Rec).text }),
          2: (r) => ({ ...r, v3: true }),
        },
      },
    ];
    remote.apply([
      {
        path: 'data/recipes.json',
        content: serializeCollectionFile({ schemaVersion: 1, records: [{ id: 'r', updatedAt: '2026-11-01T00:00:00.000Z', text: 'Pasta', extra: 1 } as SyncRecord] }),
        encoding: 'utf-8',
      },
    ]);
    const a = new Device('dev-a', remote, undefined, () => cols);
    const events: string[] = [];
    await a.sync({ onEvent: (e) => events.push(e.type) });
    expect(events).toContain('migrated');
    expect(await a.all('recipes')).toEqual([{ id: 'r', updatedAt: '2026-11-01T00:00:00.000Z', text: 'Pasta', extra: 1, title: 'Pasta', v3: true }]);
    const file = parseCollectionFile(remote.readText('data/recipes.json')!);
    expect(file.schemaVersion).toBe(3);
    expect(file.records[0]).toMatchObject({ title: 'Pasta', v3: true });
  });

  it('feeds remote timestamps into the hybrid clock', async () => {
    const { remote, a } = twoDevices();
    const future = '2027-01-01T00:00:00.000Z';
    remote.apply([
      { path: 'data/notes.json', content: serializeCollectionFile({ schemaVersion: 1, records: [{ id: 'n', updatedAt: future }] }), encoding: 'utf-8' },
    ]);
    await a.sync();
    expect(a.clock.now() > future).toBe(true);
  });

  it('propagates deletes and purges old tombstones locally', async () => {
    const { a, b } = twoDevices();
    await a.write<Rec>('favorites', { id: 'f1' });
    await a.sync();
    await b.sync();
    await b.remove('favorites', 'f1');
    await b.sync();
    await a.sync();
    expect(await a.live('favorites')).toEqual([]);
    expect((await a.all('favorites'))[0]!.deleted).toBe(true);
    // 40 days later the tombstone disappears everywhere
    await a.sync({ now: () => new Date('2027-02-01T00:00:00.000Z') });
    await a.write<Rec>('favorites', { id: 'other' });
    await a.sync({ now: () => new Date('2027-02-01T00:00:00.000Z') });
    expect((await a.all('favorites')).map((r) => r.id)).toEqual(['other']);
  });

  it('first sync uploads local data into an empty remote', async () => {
    const remote = new MockRemote();
    const a = new Device('dev-a', remote);
    await a.write<Rec>('recipes', { id: 'r', text: 'x' });
    await a.db.outbox.clear(); // e.g. data that existed before sync was set up
    await a.sync();
    expect(remote.readText('data/recipes.json')).toContain('"id":"r"');
  });
});

describe('sync engine – Device helper sanity', () => {
  it('uses separate databases per device', async () => {
    const remote = new MockRemote();
    const a = new Device('a', remote);
    const b = new Device('b', remote);
    await a.write<Rec>('notes', { id: 'x' });
    expect(await b.all('notes')).toEqual([]);
  });
});
