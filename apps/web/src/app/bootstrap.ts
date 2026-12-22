import { initDevice } from '../data/device';
import { startImportQueue } from '../services/import-queue';
import { startSync } from '../adapters/sync/controller';
import { initImageLayer } from '../adapters/images';
import { expireDeletedRecipes, reclassifyDiets } from '../services/recipes';
import { pruneImportDrafts } from '../services/import-draft';
import { requestPersistentStorage } from '../services/storage';
import { initTheme } from '../services/theme';
import { watchChosenPalette } from '../services/palettes';

/**
 * App start-up: device id + clock, then image layer, sync engine and the
 * persistent import queue (all fire-and-forget, never blocking first paint).
 * The sync scheduler runs on start, when the app becomes visible, every 60 s
 * (visible + online), 2.5 s after local changes and when the device comes online.
 */
export async function bootstrap(): Promise<void> {
  initTheme();
  await initDevice();
  // changes of the custom palette in use, e.g. from the other phone (decision 273)
  watchChosenPalette();
  void requestPersistentStorage();
  // Image layer first: it registers its after-sync hook before the first sync runs.
  initImageLayer();
  void startSync();
  void startImportQueue();
  // "Zuletzt gelöscht": images of recipes deleted ~30 days ago are removed.
  void expireDeletedRecipes().catch(() => undefined);
  // Started imports are kept for 7 days, then removed without a notice (decision 185).
  void pruneImportDrafts().catch(() => undefined);
  // Diet rules or the catalog may have changed since the last start (decision 78).
  void reclassifyDiets().catch(() => undefined);
}
