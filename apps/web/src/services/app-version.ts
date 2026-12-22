import { useEffect, useState } from 'react';

/**
 * Which version of the app is running (decision 254, before 246): the build time from `__BUILD_TIME__` and whether a
 * new version is installed but not yet active. Only read locally, nothing is sent anywhere.
 */

/** Build time of the running app (ISO string), undefined when unknown. */
export function buildTime(): string | undefined {
  return typeof __BUILD_TIME__ === 'string' && __BUILD_TIME__ ? __BUILD_TIME__ : undefined;
}

/** "22.12.2026, 08:28" in the phone's local time; undefined for a missing or broken value. */
export function formatBuildTime(iso: string | undefined): string | undefined {
  const d = iso ? new Date(iso) : undefined;
  if (!d || Number.isNaN(d.getTime())) return undefined;
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

/** A service worker update is waiting (`registration.waiting`); false when it cannot be read. */
export async function readUpdateWaiting(): Promise<boolean> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    return Boolean(reg?.waiting);
  } catch {
    return false;
  }
}

export interface AppVersion {
  /** Formatted build time, undefined when unknown. */
  built?: string;
  updateWaiting: boolean;
}

export function useAppVersion(): AppVersion {
  const [updateWaiting, setUpdateWaiting] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void readUpdateWaiting().then((w) => {
      if (!cancelled) setUpdateWaiting(w);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const built = formatBuildTime(buildTime());
  return built ? { built, updateWaiting } : { updateWaiting };
}
