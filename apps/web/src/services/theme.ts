import { useSyncExternalStore } from 'react';
import {
  brand,
  COLOR_SCHEME_STORAGE_KEY,
  colorSchemes,
  DEFAULT_COLOR_SCHEME,
  isColorSchemeId,
  manifestFileFor,
  THEME_STORAGE_KEY,
  themeBarColor,
  type ColorScheme,
  type ColorSchemeId,
  type ThemePreference,
} from '@recip/shared/brand';

/**
 * Light / dark / follow-the-phone and the colour scheme, both chosen per device. Kept in localStorage (not IndexedDB)
 * because index.html must read it synchronously before the first paint – see
 * `themeBootScript()` in brand.ts.
 */
export type { ColorScheme, ColorSchemeId, ThemePreference };
export { colorSchemes };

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

export function getColorSchemeId(): ColorSchemeId {
  try {
    const v = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (isColorSchemeId(v)) return v;
  } catch {
    // storage blocked – fall back to the default
  }
  return DEFAULT_COLOR_SCHEME;
}

/** Sets `data-theme` and `data-color-theme` on <html> and the status bar colour (theme-color meta). */
export function applyTheme(pref: ThemePreference = getThemePreference(), scheme: ColorSchemeId = getColorSchemeId()): void {
  document.documentElement.setAttribute('data-theme', pref);
  document.documentElement.setAttribute('data-color-theme', scheme);
  const color = themeBarColor(resolvedScheme(pref), scheme);
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
  applyManifest(pref, scheme);
}

/**
 * Points `<link rel="manifest">` at the manifest of this scheme and mode (decision 235). Chrome reads it at its next
 * WebAPK update check and then colours the Android navigation bar. Only the file name changes; without a link
 * (dev server) nothing happens.
 */
function applyManifest(pref: ThemePreference, scheme: ColorSchemeId): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const href = link?.getAttribute('href');
  if (!link || !href) return;
  link.setAttribute('href', href.replace(/[^/]*$/, manifestFileFor(scheme, resolvedScheme(pref))));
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

export function setColorScheme(id: ColorSchemeId): void {
  try {
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, id);
  } catch {
    // not persisted, still applied for this session
  }
  applyTheme(getThemePreference(), id);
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

export function useColorSchemeId(): ColorSchemeId {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getColorSchemeId,
    getColorSchemeId,
  );
}
