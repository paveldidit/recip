import { useCallback, useEffect, useState } from 'react';
import { setLocal } from '../data/kv';
import { getImageLayer, imageStore } from '../adapters/images';

export interface StorageInfo {
  usage?: number;
  quota?: number;
  persisted?: boolean;
  images: { count: number; bytes: number };
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const images = await imageStore.usage();
  const info: StorageInfo = { images };
  try {
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      if (e.usage !== undefined) info.usage = e.usage;
      if (e.quota !== undefined) info.quota = e.quota;
    }
    if (navigator.storage?.persisted) info.persisted = await navigator.storage.persisted();
  } catch {
    /* not supported */
  }
  return info;
}

/** Storage info + refresh function (estimate is not observable). */
export function useStorageInfo(): [StorageInfo | undefined, () => void] {
  const [info, setInfo] = useState<StorageInfo>();
  const refresh = useCallback(() => {
    void getStorageInfo().then(setInfo);
  }, []);
  useEffect(refresh, [refresh]);
  return [info, refresh];
}

/** Asks the browser not to evict our data. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** Setting "Alle Bilder offline verfügbar machen"; turning it on downloads all large images now. */
export async function setOfflineAllImages(on: boolean): Promise<number> {
  await setLocal('offlineAllImages', on);
  if (!on) return 0;
  return (await getImageLayer()?.downloadAll()) ?? 0;
}

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/** Running as installed home-screen app? */
export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function formatBytes(n: number | undefined): string | undefined {
  if (n === undefined) return undefined;
  const nf = (v: number, d = 1) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d }).format(v);
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${nf(n / 1024, 0)} KB`;
  if (n < 1024 ** 3) return `${nf(n / 1024 ** 2)} MB`;
  return `${nf(n / 1024 ** 3)} GB`;
}
