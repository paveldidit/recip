import { initDevice } from '../data/device';
import { startImportQueue } from '../services/import-queue';

/**
 * App start-up: device id + clock, then (wired by the integration step)
 * sync engine, image layer and import queue.
 */
export async function bootstrap(): Promise<void> {
  await initDevice();
  void startImportQueue();
  if (navigator.storage?.persist) {
    void navigator.storage.persisted().then((p) => (p ? undefined : navigator.storage.persist()));
  }
}
