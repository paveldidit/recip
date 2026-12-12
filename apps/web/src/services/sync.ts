import type { SyncState } from '@recip/shared';
import { createStore } from './store';
import { useLive } from './live';
import { db, type SyncLogEntry } from '../data/db';

/**
 * Sync status + triggers for the UI. The engine (adapters/sync) registers its
 * implementation via `setSyncController` at start-up. Signatures frozen.
 */
export interface SyncController {
  /** Run a sync now (no-op when not configured). */
  syncNow(reason?: string): Promise<void>;
}

export const syncStateStore = createStore<SyncState>({ status: 'disabled' });
let controller: SyncController = { syncNow: async () => undefined };

export function setSyncController(c: SyncController) {
  controller = c;
}

export function requestSync(reason?: string): Promise<void> {
  return controller.syncNow(reason);
}

export function useSyncState(): SyncState {
  return syncStateStore.use();
}

/** Last sync log entries, newest first (settings → "Verlauf anzeigen"). */
export function useSyncLog(limit = 200): SyncLogEntry[] | undefined {
  return useLive(() => db.syncLog.orderBy('id').reverse().limit(limit).toArray(), [limit]);
}

/**
 * Ids of records of one collection that changed here and are not uploaded yet (U37).
 * Empty once the sync has pushed them.
 */
export function usePendingRecordIds(collection: string): Set<string> | undefined {
  return useLive(async () => new Set((await db.outbox.where('collection').equals(collection).toArray()).map((e) => e.recordId)), [collection]);
}
