import { beforeEach, describe, expect, it } from 'vitest';
import type { ShoppingItem, SyncRecord } from '@recip/shared';
import { resetDb, db } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { setLocal } from '../../src/data/kv';
import { repos } from '../../src/repositories';
import { buildSetupString, encodeSetupString, parseSetupString } from '../../src/services/setup';
import { BackupError, buildBackup, importBackup } from '../../src/services/backup';
import { stableStringify } from '@recip/shared';

beforeEach(async () => {
  resetDb();
  await initDevice();
});

describe('setup string', () => {
  it('round-trips via base64url and tolerates whitespace', () => {
    const p = { v: 1 as const, owner: 'someone', repo: 'recip-data', branch: 'main', token: 'tok_ü+/=', workerUrl: 'https://w.example', workerKey: 'k' };
    const s = encodeSetupString(p);
    expect(s).toMatch(/^recip-setup:[A-Za-z0-9_-]+$/);
    expect(parseSetupString(`  ${s.slice(0, 20)}\n${s.slice(20)} `)).toEqual(p);
  });

  it('rejects garbage', () => {
    expect(parseSetupString('hello')).toBeUndefined();
    expect(parseSetupString('recip-setup:!!!')).toBeUndefined();
    expect(parseSetupString(encodeSetupString({ v: 1, owner: '', repo: 'r', branch: 'main', token: 't' }))).toBeUndefined();
  });

  it('is only available when sync is configured', async () => {
    expect(await buildSetupString()).toBeUndefined();
    await setLocal('sync', { provider: 'github', owner: 'o', repo: 'r', branch: 'main', token: 't' });
    expect(parseSetupString((await buildSetupString())!)).toMatchObject({ owner: 'o', token: 't' });
  });
});

describe('backup', () => {
  it('exports all collections incl. tombstones and never local secrets', async () => {
    await setLocal('sync', { provider: 'github', owner: 'o', repo: 'r', branch: 'main', token: 'secret-token' });
    await setLocal('worker', { url: 'https://w', key: 'secret-key' });
    await repos.shopping.put({ id: 's1', text: 'Milch', checked: false } as ShoppingItem);
    await repos.shopping.put({ id: 's2', text: 'Brot', checked: false } as ShoppingItem);
    await repos.shopping.remove('s2');
    const b = await buildBackup();
    expect(b.collections.shopping!.records.map((r) => [r.id, !!r.deleted])).toEqual([
      ['s1', false],
      ['s2', true],
    ]);
    expect(Object.keys(b.collections)).toContain('recipes');
    const text = stableStringify(b);
    expect(text).not.toContain('secret-token');
    expect(text).not.toContain('secret-key');
  });

  it('imports by merging: newer local data wins, older/new records are taken over and queued for sync', async () => {
    const local = await repos.shopping.put({ id: 's1', text: 'Milch (neu)', checked: false } as ShoppingItem);
    const backup = await buildBackup();
    backup.collections.shopping!.records = [
      { ...local, text: 'Milch (alt)', updatedAt: '2020-01-01T00:00:00.000Z' } as SyncRecord,
      { id: 's9', updatedAt: '2026-01-01T00:00:00.000Z', text: 'Reis', checked: true, extra: 'kept' } as SyncRecord,
    ];
    await db.outbox.clear();
    const n = await importBackup(JSON.stringify(backup));
    expect(n).toBe(1);
    expect((await repos.shopping.get('s1'))!.text).toBe('Milch (neu)');
    expect(await repos.shopping.get('s9')).toMatchObject({ text: 'Reis', extra: 'kept', updatedAt: '2026-01-01T00:00:00.000Z' });
    expect(await db.outbox.count()).toBe(1);
  });

  it('rejects invalid files and newer schemas', async () => {
    await expect(importBackup('{}')).rejects.toBeInstanceOf(BackupError);
    await expect(importBackup('nope')).rejects.toMatchObject({ kind: 'invalid' });
    const b = await buildBackup();
    b.collections.shopping!.schemaVersion = 99;
    await expect(importBackup(JSON.stringify(b))).rejects.toMatchObject({ kind: 'newer-schema' });
  });
});
