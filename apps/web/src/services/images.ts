import { useEffect, useState } from 'react';

/**
 * Image access for the UI. Real implementation (ImageStore + background download)
 * is provided by the sync/images work stream; the hook signature is frozen.
 */
export type ImageResolver = (name: string) => Promise<Blob | undefined>;

let resolver: ImageResolver = async () => undefined;
const urlCache = new Map<string, string>();
const listeners = new Set<() => void>();

/** Called by the image layer at start-up. */
export function setImageResolver(r: ImageResolver) {
  resolver = r;
  listeners.forEach((l) => l());
}

/** Invalidate after a download finished so hooks retry. */
export function notifyImageAvailable(name: string) {
  urlCache.delete(name);
  listeners.forEach((l) => l());
}

/** Object URL for a stored image file name (undefined while loading / not available). */
export function useImageUrl(name: string | undefined): string | undefined {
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
    void resolver(name).then((blob) => {
      if (cancelled || !blob) return;
      const u = URL.createObjectURL(blob);
      urlCache.set(name, u);
      setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [name, tick]);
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
