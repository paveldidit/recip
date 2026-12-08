import type { SyncState } from '@recip/shared';
import { createStore } from './store';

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
