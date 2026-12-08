import { beforeEach, describe, expect, it } from 'vitest';
import { SyncError, type ShoppingItem } from '@recip/shared';
import { resetDb, db } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { setLocal } from '../../src/data/kv';
import { repos } from '../../src/repositories';
import { syncStateStore, requestSync } from '../../src/services/sync';
import { reconfigureSync, startSync, stopSync } from '../../src/adapters/sync/controller';
import { MockRemote, MockSyncAdapter } from '../../src/adapters/sync/mock';

const cfg = { provider: 'github' as const, owner: 'me', repo: 'data', branch: 'main', token: 'x' };

describe('sync controller', () => {
  let remote: MockRemote;
  let adapter: MockSyncAdapter;
  beforeEach(async () => {
    stopSync();
    resetDb();
    await initDevice();
    remote = new MockRemote();
    adapter = new MockSyncAdapter(remote);
    await startSync({ manual: true, adapterFactory: () => adapter, env: { isOnline: () => true, isVisible: () => true, onOnline: () => () => {}, onVisible: () => () => {}, now: () => Date.now() } });
  });

  it('is disabled without configuration', () => {
    expect(syncStateStore.get()).toEqual({ status: 'disabled' });
  });

  it('syncs through repositories and publishes idle state with pending count', async () => {
    await repos.shopping.put({ id: 's1', text: 'Milch', checked: false } as ShoppingItem);
    expect(await db.outbox.count()).toBe(1);
    await setLocal('sync', cfg);
    await reconfigureSync();
    const s = syncStateStore.get();
    expect(s).toMatchObject({ status: 'idle', pending: 0 });
    expect(s.status === 'idle' && s.lastSyncAt).toBeTruthy();
    expect(remote.readText('data/shopping.json')).toContain('Milch');
    expect((await db.syncLog.toArray()).length).toBeGreaterThan(0);
  });

  it('publishes error kinds (unauthorized) and offline', async () => {
    await setLocal('sync', cfg);
    adapter.fetchSnapshot = async () => {
      throw new SyncError('unauthorized', 'HTTP 401');
    };
    await requestSync('manual');
    expect(syncStateStore.get()).toMatchObject({ status: 'error', kind: 'unauthorized' });
    adapter.fetchSnapshot = async () => {
      throw new SyncError('offline', 'network');
    };
    await requestSync('manual');
    expect(syncStateStore.get()).toMatchObject({ status: 'offline' });
  });
});
