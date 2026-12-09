import { useSyncExternalStore } from 'react';
import { brand, THEME_STORAGE_KEY, themeBarColor, type ThemePreference } from '@recip/shared/brand';

/**
 * Light / dark / follow-the-phone, chosen per device. Kept in localStorage (not IndexedDB)
 * because index.html must read it synchronously before the first paint – see
 * `themeBootScript()` in brand.ts.
 */
export type { ThemePreference };

const listeners = new Set<() => void>();
const darkQuery = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : undefined);

function isPreference(v: unknown): v is ThemePreference {
  return v === 'light' || v === 'dark' || v === 'system';
}

export function getThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    if (isPreference(v)) return v;
  } catch {
    // storage blocked – fall back to the default
  }
  return brand.defaultTheme;
}

/** The scheme that is actually shown right now. */
export function resolvedScheme(pref: ThemePreference = getThemePreference()): 'light' | 'dark' {
  if (pref === 'system') return darkQuery()?.matches ? 'dark' : 'light';
  return pref;
}

/** Sets `data-theme` on <html> and the status bar colour (theme-color meta). */
export function applyTheme(pref: ThemePreference = getThemePreference()): void {
  document.documentElement.setAttribute('data-theme', pref);
  const color = themeBarColor(resolvedScheme(pref));
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // not persisted, still applied for this session
  }
  applyTheme(pref);
  listeners.forEach((l) => l());
}

/** Applies the saved theme and follows changes of the phone setting (for "system"). */
export function initTheme(): void {
  applyTheme();
  darkQuery()?.addEventListener?.('change', () => {
    if (getThemePreference() === 'system') applyTheme('system');
  });
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getThemePreference,
    getThemePreference,
  );
}
