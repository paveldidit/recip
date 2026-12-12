import { getLocal } from '../../data/kv';
import { plural, t } from '../../i18n';
import { repos } from '../../repositories';
import { notifyImageAvailable, setImageResolver, setImageService } from '../../services/images';
import { fetchImageViaWorker } from '../import/worker-client';
import { getSyncAdapter, onAfterSync, syncLog } from '../sync/controller';
import { ImageLayer } from './layer';
import { canvasCodec } from './process';
import { ImageSyncQueue } from './queue';
import { DexieImageStore } from './store';

export const imageStore = new DexieImageStore();
export const imageQueue = new ImageSyncQueue(imageStore);

let layer: ImageLayer | undefined;
let unsubscribe: (() => void) | undefined;

async function listImages(includeLarge: boolean): Promise<string[]> {
  const recipes = await repos.recipes.all();
  const names: string[] = [];
  for (const r of recipes) {
    if (r.imageThumb) names.push(r.imageThumb);
    if (includeLarge && r.image) names.push(r.image);
    // Step photos load on demand (cooking mode, recipe page); only "all images offline" fetches them ahead.
    if (includeLarge) for (const s of r.stepImages ?? []) names.push(s.imageThumb, s.image);
  }
  return names;
}

/** Wires the image layer: resolver for useImageUrl, image service, transfer after each data sync. */
export function initImageLayer(): ImageLayer {
  unsubscribe?.();
  layer = new ImageLayer({
    store: imageStore,
    queue: imageQueue,
    codec: canvasCodec,
    getAdapter: getSyncAdapter,
    listImages,
    offlineAll: async () => !!(await getLocal('offlineAllImages')),
    isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    notify: notifyImageAvailable,
    fetchRemote: (url) => fetchImageViaWorker(url),
    log: (level, kind, n = 0) =>
      void syncLog(level, plural(kind === 'images' ? t.settings.syncLog.images : t.settings.syncLog.imagesDownloaded, n)),
  });
  const l = layer;
  setImageResolver(
    (name) => l.resolve(name),
    (name) => imageStore.get(name),
  );
  setImageService({
    saveRecipeImage: (recipeId, source) => l.saveRecipeImage(recipeId, source),
    saveRecipeImageFromUrl: (recipeId, url) => l.saveRecipeImageFromUrl(recipeId, url),
    discardImages: (names) => l.discardImages(names),
  });
  unsubscribe = onAfterSync(({ adapter, result }) => l.afterSync(adapter, result));
  return l;
}

export function getImageLayer(): ImageLayer | undefined {
  return layer;
}
