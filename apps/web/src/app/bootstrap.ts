import { initDevice } from '../data/device';
import { startSync } from '../adapters/sync/controller';
import { initImageLayer } from '../adapters/images';
import { requestPersistentStorage } from '../services/storage';

/**
 * App start-up: device id + clock, then image layer and sync engine.
 * The sync scheduler runs on start, when the app becomes visible, every 60 s
 * (visible + online), 2.5 s after local changes and when the device comes online.
 */
export async function bootstrap(): Promise<void> {
  await initDevice();
  void requestPersistentStorage();
  // Image layer first: it registers its after-sync hook before the first sync runs.
  initImageLayer();
  void startSync();

  // HOOK(import-queue): the import strand starts its background import queue here,
  // e.g. `startImportQueue();` – it must not block start-up (fire and forget).
}
