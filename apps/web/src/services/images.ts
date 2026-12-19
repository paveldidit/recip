import { useEffect, useState } from 'react';

/**
 * Image access for the UI. Real implementation (ImageStore + background download)
 * is provided by the sync/images work stream; the hook signature is frozen.
 */
export type ImageResolver = (name: string) => Promise<Blob | undefined>;

let resolver: ImageResolver = async () => undefined;
/** Looks only in the local cache, never downloads. */
let localResolver: ImageResolver = async () => undefined;
const urlCache = new Map<string, string>();
const listeners = new Set<() => void>();

/** Called by the image layer at start-up. */
export function setImageResolver(r: ImageResolver, local?: ImageResolver) {
  resolver = r;
  if (local) localResolver = local;
  listeners.forEach((l) => l());
}

/** Loads images into the local cache ahead of time (e.g. the next step's photo while cooking). */
export function prefetchImages(names: (string | undefined)[]): void {
  for (const n of names) if (n && !urlCache.has(n)) void resolver(n).catch(() => undefined);
}

/** The stored file of an image (from the cache or downloaded), e.g. to cut it out again. */
export function loadImage(name: string): Promise<Blob | undefined> {
  return resolver(name).catch(() => undefined);
}

/** Invalidate after a download finished so hooks retry. */
export function notifyImageAvailable(name: string) {
  urlCache.delete(name);
  listeners.forEach((l) => l());
}

/**
 * Object URL for a stored image file name (undefined while loading / not available).
 * With `localOnly` the image is only taken from the local cache (no download, no mobile data).
 */
export function useImageUrl(name: string | undefined, opts: { localOnly?: boolean } = {}): string | undefined {
  const localOnly = !!opts.localOnly;
  const [url, setUrl] = useState<string | undefined>(() => (name ? urlCache.get(name) : undefined));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((x) => x + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    if (!name) {
      setUrl(undefined);
      return;
    }
    const cached = urlCache.get(name);
    if (cached) {
      setUrl(cached);
      return;
    }
    void (localOnly ? localResolver : resolver)(name).then((blob) => {
      if (cancelled || !blob) return;
      const u = URL.createObjectURL(blob);
      urlCache.set(name, u);
      setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [name, tick, localOnly]);
  return url;
}

/** Result of attaching an image to a recipe – store these fields on the recipe. */
export interface RecipeImageFields {
  image: string;
  imageThumb: string;
  imagePlaceholder: string;
}

export interface ImageService {
  /** Resizes/encodes (1200 px + 400 px thumb, WebP/JPEG), stores locally and queues upload. */
  saveRecipeImage(recipeId: string, source: Blob): Promise<RecipeImageFields>;
  /** Downloads a remote image URL via the worker proxy, then saveRecipeImage. */
  saveRecipeImageFromUrl(recipeId: string, url: string): Promise<RecipeImageFields | undefined>;
  /** Queues deletion of the old files (call when an image is replaced/removed). */
  discardImages(names: (string | undefined)[]): Promise<void>;
}

let imageService: ImageService = {
  async saveRecipeImage() {
    throw new Error('image service not initialised');
  },
  async saveRecipeImageFromUrl() {
    return undefined;
  },
  async discardImages() {},
};

/** Wired at start-up by the image layer (adapters/images). Signature frozen. */
export function setImageService(s: ImageService) {
  imageService = s;
}

export function images(): ImageService {
  return imageService;
}
