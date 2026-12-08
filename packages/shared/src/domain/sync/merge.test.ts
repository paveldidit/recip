import { describe, expect, it } from 'vitest';
import type { SyncRecord } from '../../models/base';
import {
  diffRecords,
  isExpiredTombstone,
  maxUpdatedAt,
  mergeRecords,
  migrateRecords,
  parseCollectionFile,
  serializeCollectionFile,
  stableStringify,
  wins,
} from './merge';

interface Item extends SyncRecord {
  text?: string;
  checked?: boolean;
}

const now = new Date('2026-12-01T12:00:00.000Z');
const ts = (min: number) => new Date(now.getTime() + min * 60_000).toISOString();
const rec = (id: string, min: number, extra: Partial<Item> = {}, by = 'dev-a'): Item => ({ id, updatedAt: ts(min), updatedBy: by, ...extra });

describe('mergeRecords', () => {
  it('takes the newer version per record and unions both sides', () => {
    const local = [rec('a', 2, { text: 'local' }), rec('b', 0, { text: 'only local' })];
    const remote = [rec('a', 1, { text: 'remote' }), rec('c', 0, { text: 'only remote' })];
    const out = mergeRecords(local, remote, { now });
    expect(out.map((r) => [r.id, r.text])).toEqual([
      ['a', 'local'],
      ['b', 'only local'],
      ['c', 'only remote'],
    ]);
  });

  it('is symmetric (both devices compute the same result)', () => {
    const a = [rec('x', 5, { text: 'A' }, 'dev-a'), rec('y', 1, { text: 'A' }, 'dev-a'), rec('z', 3, { deleted: true }, 'dev-a')];
    const b = [rec('x', 5, { text: 'B' }, 'dev-b'), rec('y', 2, { text: 'B' }, 'dev-b'), rec('z', 2, { text: 'B' }, 'dev-b')];
    expect(mergeRecords(a, b, { now })).toEqual(mergeRecords(b, a, { now }));
  });

  it('breaks updatedAt ties by device id, then by content', () => {
    const a = rec('x', 5, { text: 'A' }, 'dev-a');
    const b = rec('x', 5, { text: 'B' }, 'dev-b');
    expect(wins(b, a)).toBe(true);
    expect(mergeRecords([a], [b], { now })[0]!.text).toBe('B');
    expect(mergeRecords([b], [a], { now })[0]!.text).toBe('B');
    const c = rec('x', 5, { text: 'C' }, 'dev-a');
    expect(mergeRecords([a], [c], { now })).toEqual(mergeRecords([c], [a], { now }));
  });

  it('a newer delete wins over an older edit', () => {
    const out = mergeRecords([rec('a', 1, { text: 'edit' })], [rec('a', 2, { deleted: true })], { now });
    expect(out[0]!.deleted).toBe(true);
  });

  it('an edit newer than the delete resurrects the record, an older one does not', () => {
    const tomb = rec('a', 5, { deleted: true });
    expect(mergeRecords([rec('a', 6, { text: 'again' })], [tomb], { now })[0]).toMatchObject({ text: 'again' });
    expect(mergeRecords([rec('a', 6, { text: 'again' })], [tomb], { now })[0]!.deleted).toBeUndefined();
    expect(mergeRecords([rec('a', 4, { text: 'stale' })], [tomb], { now })[0]!.deleted).toBe(true);
  });

  it('preserves unknown fields of the winning record', () => {
    const remote = [{ ...rec('a', 3), futureField: { nested: [1, 2] }, text: 'new' }];
    const out = mergeRecords([rec('a', 1, { text: 'old' })], remote, { now });
    expect(out[0]).toEqual(remote[0]);
  });

  it('purges tombstones older than 30 days, keeps younger ones and live records', () => {
    const old = { id: 'old', updatedAt: new Date(now.getTime() - 31 * 86_400_000).toISOString(), deleted: true };
    const young = { id: 'young', updatedAt: new Date(now.getTime() - 29 * 86_400_000).toISOString(), deleted: true };
    const oldLive = { id: 'live', updatedAt: new Date(now.getTime() - 400 * 86_400_000).toISOString() };
    const out = mergeRecords([old], [young, oldLive], { now });
    expect(out.map((r) => r.id)).toEqual(['live', 'young']);
    expect(isExpiredTombstone(old, now)).toBe(true);
    expect(isExpiredTombstone(oldLive, now)).toBe(false);
  });

  it('deduplicates duplicate ids within one side deterministically', () => {
    const out = mergeRecords([], [rec('a', 1, { text: '1' }), rec('a', 2, { text: '2' })], { now });
    expect(out).toHaveLength(1);
    expect(out[0]!.text).toBe('2');
  });
});

describe('collection file', () => {
  it('serialises sorted by id with sorted keys, one record per line', () => {
    const text = serializeCollectionFile({ schemaVersion: 2, records: [{ updatedAt: 't', id: 'b', z: 1, a: 2 } as SyncRecord, { id: 'a', updatedAt: 't' }] });
    expect(text).toBe('{"schemaVersion":2,"records":[\n{"id":"a","updatedAt":"t"},\n{"a":2,"id":"b","updatedAt":"t","z":1}\n]}\n');
    expect(parseCollectionFile(text)).toEqual({
      schemaVersion: 2,
      records: [{ id: 'a', updatedAt: 't' }, { a: 2, id: 'b', updatedAt: 't', z: 1 }],
    });
  });

  it('is byte-identical regardless of key and record order', () => {
    const r1 = { id: 'x', updatedAt: 't', text: 'a', nested: { b: 1, a: 2 } };
    const r2 = { nested: { a: 2, b: 1 }, text: 'a', updatedAt: 't', id: 'x' };
    expect(stableStringify(r1)).toBe(stableStringify(r2));
    expect(serializeCollectionFile({ schemaVersion: 1, records: [r1, { id: 'a', updatedAt: 't' }] })).toBe(
      serializeCollectionFile({ schemaVersion: 1, records: [{ id: 'a', updatedAt: 't' }, r2] }),
    );
  });

  it('parses empty files, bare arrays and skips invalid records', () => {
    expect(parseCollectionFile(serializeCollectionFile({ schemaVersion: 1, records: [] }))).toEqual({ schemaVersion: 1, records: [] });
    expect(parseCollectionFile('[{"id":"a","updatedAt":"t"},{"nope":1}]')).toEqual({ schemaVersion: 1, records: [{ id: 'a', updatedAt: 't' }] });
    expect(() => parseCollectionFile('not json')).toThrow();
  });
});

describe('helpers', () => {
  it('migrates step by step and keeps unknown fields', () => {
    const migrations = {
      1: (r: SyncRecord) => ({ ...r, v2: true }),
      2: (r: SyncRecord) => ({ ...r, v3: true }),
    };
    const out = migrateRecords([{ id: 'a', updatedAt: 't', keep: 'me' } as SyncRecord], 1, 3, migrations);
    expect(out[0]).toEqual({ id: 'a', updatedAt: 't', keep: 'me', v2: true, v3: true });
    expect(migrateRecords(out, 3, 3, migrations)).toBe(out);
  });

  it('diffs record sets', () => {
    const prev = [rec('a', 1), rec('b', 1), rec('c', 1)];
    const next = [rec('a', 1), rec('b', 2)];
    expect(diffRecords(prev, next)).toEqual({ changed: [next[1]], removedIds: ['c'] });
  });

  it('finds the newest timestamp', () => {
    expect(maxUpdatedAt([rec('a', 1), rec('b', 7), rec('c', 3)])).toBe(ts(7));
    expect(maxUpdatedAt([])).toBeUndefined();
  });
});
