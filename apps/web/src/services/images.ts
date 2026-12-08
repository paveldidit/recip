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
