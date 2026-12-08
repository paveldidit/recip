import { SyncError, type RemoteSnapshot, type SyncAdapter } from '@recip/shared';
import { collections } from '../../data/collections';
import { getClock, getDeviceId } from '../../data/device';
import { getLocal, setLocal, type LocalSettings } from '../../data/kv';
import { fmt, plural, t } from '../../i18n';
import { onLocalChange } from '../../repositories';
import { setSyncController, syncStateStore } from '../../services/sync';
import { DexieLocalStore } from './dexie-store';
import { SyncEngine, type SyncEvent, type SyncRunResult } from './engine';
import { GitHubSyncAdapter, retryAtOf } from './github';
import { browserEnv, SyncScheduler, type SchedulerOptions } from './scheduler';

export type SyncConfig = NonNullable<LocalSettings['sync']>;

export interface AfterSyncContext {
  adapter: SyncAdapter;
  result: SyncRunResult;
}
type AfterSyncHook = (ctx: AfterSyncContext) => Promise<void> | void;

export interface SyncControllerOptions extends SchedulerOptions {
  /** Creates the adapter for a config (tests inject a MockSyncAdapter). */
  adapterFactory?: (cfg: SyncConfig) => SyncAdapter;
  /** Don't attach browser listeners/intervals (tests). */
  manual?: boolean;
}

export const store = new DexieLocalStore();

let options: SyncControllerOptions = {};
let adapter: SyncAdapter | undefined;
let adapterKey = '';
let scheduler: SyncScheduler | undefined;
let unsubscribeLocal: (() => void) | undefined;
let lastSnapshot: RemoteSnapshot | undefined;
const afterSyncHooks = new Set<AfterSyncHook>();

export function remoteKeyOf(cfg: SyncConfig): string {
  return `${cfg.provider}:${cfg.owner}/${cfg.repo}#${cfg.branch}`;
}

export function createAdapter(cfg: SyncConfig): SyncAdapter {
  return options.adapterFactory?.(cfg) ?? new GitHubSyncAdapter(cfg);
}

/** Active remote adapter (undefined when sync is not configured). */
export function getSyncAdapter(): SyncAdapter | undefined {
  return adapter;
}

/** Last full snapshot seen by the data sync (file list incl. images). */
export function getLastSnapshot(): RemoteSnapshot | undefined {
  return lastSnapshot;
}

/** Runs after every successful data sync (image layer). Never blocks the data sync. */
export function onAfterSync(fn: AfterSyncHook): () => void {
  afterSyncHooks.add(fn);
  return () => afterSyncHooks.delete(fn);
}

async function currentAdapter(): Promise<{ cfg: SyncConfig; adapter: SyncAdapter } | undefined> {
  const cfg = await getLocal('sync');
  if (!cfg?.token || !cfg.owner || !cfg.repo) {
    adapter = undefined;
    adapterKey = '';
    return undefined;
  }
  const key = `${remoteKeyOf(cfg)}|${cfg.token}`;
  if (!adapter || key !== adapterKey) {
    adapter = createAdapter(cfg);
    adapterKey = key;
    lastSnapshot = undefined;
  }
  return { cfg, adapter };
}

export async function syncLog(level: 'info' | 'warn' | 'error', message: string): Promise<void> {
  try {
    await store.log(level, message);
  } catch {
    /* logging must never break sync */
  }
}

function describe(e: SyncEvent): string | undefined {
  const L = t.settings.syncLog;
  switch (e.type) {
    case 'unchanged':
      return undefined;
    case 'pulled':
      return plural(L.pulled, e.count, { collection: e.collection });
    case 'pushed':
      return fmt(L.pushed, { files: e.paths.join(', ') });
    case 'migrated':
      return fmt(L.migrated, { collection: e.collection, from: e.from, to: e.to });
    case 'conflict':
      return fmt(L.conflict, { n: e.attempt });
  }
}

async function publishIdle(lastSyncAt?: string) {
  const pending = await store.pendingCount();
  syncStateStore.set({ status: 'idle', pending, ...(lastSyncAt ? { lastSyncAt } : {}) });
}

async function runSync(reason: string): Promise<void> {
  const active = await currentAdapter();
  if (!active) {
    syncStateStore.set({ status: 'disabled' });
    return;
  }
  const env = options.env ?? browserEnv;
  const pending = await store.pendingCount();
  if (!env.isOnline()) {
    syncStateStore.set({ status: 'offline', pending });
    return;
  }
  syncStateStore.set({ status: 'syncing', pending });
  const engine = new SyncEngine({
    adapter: active.adapter,
    store,
    collections: () => collections.list(),
    remoteKey: remoteKeyOf(active.cfg),
    observe: (iso) => {
      if (!iso) return;
      getClock().observe(iso);
      void setLocal('clock', getClock().lastMillis);
    },
    onEvent: (e) => {
      const msg = describe(e);
      if (msg) void syncLog('info', msg);
    },
    commitLabel: `device ${getDeviceId().slice(0, 8)}`,
  });
  try {
    const result = await engine.run();
    if (result.snapshot) lastSnapshot = result.snapshot;
    const meta = await store.getMeta();
    await publishIdle(meta?.lastSyncAt);
    if (reason === 'manual' && result.unchanged) void syncLog('info', t.settings.syncLog.unchanged);
    for (const hook of afterSyncHooks) {
      // Fire-and-forget: images are lower priority and must never block data sync.
      void Promise.resolve()
        .then(() => hook({ adapter: active.adapter, result }))
        .catch((e: unknown) => void syncLog('warn', fmt(t.settings.syncLog.imagesFailed, { message: String((e as Error)?.message ?? e) })));
    }
  } catch (e) {
    const err = e instanceof SyncError ? e : new SyncError('unknown', String((e as Error)?.message ?? e), e);
    const pendingNow = await store.pendingCount();
    if (err.kind === 'offline') {
      syncStateStore.set({ status: 'offline', pending: pendingNow });
    } else {
      syncStateStore.set({ status: 'error', kind: err.kind, message: t.sync.errors[err.kind], pending: pendingNow });
      const retryAt = retryAtOf(err);
      if (retryAt) scheduler?.pauseUntil(retryAt);
    }
    void syncLog(err.kind === 'offline' ? 'warn' : 'error', fmt(t.settings.syncLog.failed, { message: `${err.kind} – ${err.message}` }));
  }
}

/**
 * Starts the sync runtime: scheduler (start / visible / 60 s / online /
 * 2.5 s after local changes) and the controller used by `requestSync()`.
 */
export async function startSync(opts: SyncControllerOptions = {}): Promise<void> {
  stopSync();
  options = opts;
  scheduler = new SyncScheduler(runSync, opts);
  setSyncController({ syncNow: (reason) => scheduler!.trigger(reason ?? 'manual') });
  unsubscribeLocal = onLocalChange(() => {
    void refreshPending();
    scheduler?.schedule('local-change');
  });
  if (opts.manual) {
    await scheduler.trigger('start');
    return;
  }
  void scheduler.start();
}

export function stopSync(): void {
  scheduler?.stop();
  scheduler = undefined;
  unsubscribeLocal?.();
  unsubscribeLocal = undefined;
}

/** Call after the sync settings changed (saved, disabled, token renewed). */
export async function reconfigureSync(): Promise<void> {
  const active = await currentAdapter();
  if (!active) {
    syncStateStore.set({ status: 'disabled' });
    return;
  }
  await scheduler?.trigger('manual');
}

/** Updates the pending counter in the published state (after local writes). */
export async function refreshPending(): Promise<void> {
  const s = syncStateStore.get();
  if (s.status === 'disabled' || s.status === 'syncing') return;
  const pending = await store.pendingCount();
  if (pending !== s.pending) syncStateStore.set({ ...s, pending });
}
