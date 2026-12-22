import { useSyncExternalStore } from 'react';
import {
  brand,
  COLOR_SCHEME_STORAGE_KEY,
  colorSchemes,
  CUSTOM_COLOR_THEME,
  CUSTOM_PALETTE_STORAGE_KEY,
  CUSTOM_PALETTE_STYLE_ID,
  customPaletteId,
  customSchemeId,
  DEFAULT_COLOR_SCHEME,
  isColorSchemeId,
  manifestFileFor,
  parseCachedPalette,
  THEME_STORAGE_KEY,
  themeBarColor,
  type CachedPalette,
  type ColorScheme,
  type ColorSchemeId,
  type SchemeChoice,
  type ThemePreference,
} from '@recip/shared/brand';

/**
 * Light / dark / follow-the-phone and the colour scheme, both chosen per device. Kept in localStorage (not IndexedDB)
 * because index.html must read it synchronously before the first paint – see
 * `themeBootScript()` in brand.ts.
 */
export type { CachedPalette, ColorScheme, ColorSchemeId, SchemeChoice, ThemePreference };
export { colorSchemes, customSchemeId };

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

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked – fall back to the default
  }
}

/** Id of the custom palette chosen on this phone, also while its colours are not here yet (then the default scheme is shown). */
export function chosenPaletteId(): string | undefined {
  return customPaletteId(readStorage(COLOR_SCHEME_STORAGE_KEY));
}

let cacheRaw: string | null = null;
let cacheId: string | undefined;
let cacheParsed: CachedPalette | undefined;

/** The finished colours of the chosen custom palette (decision 273). Same object until something changes. */
export function getCachedPalette(): CachedPalette | undefined {
  const id = chosenPaletteId();
  const raw = id ? readStorage(CUSTOM_PALETTE_STORAGE_KEY) : null;
  if (raw !== cacheRaw || id !== cacheId) {
    cacheRaw = raw;
    cacheId = id;
    cacheParsed = parseCachedPalette(raw, id);
  }
  return cacheParsed;
}

/** The scheme that is shown: a fixed one or `custom:<id>`. Unknown values and a palette without colours = default scheme. */
export function getColorSchemeId(): SchemeChoice {
  const v = readStorage(COLOR_SCHEME_STORAGE_KEY);
  if (isColorSchemeId(v)) return v;
  const cached = getCachedPalette();
  return cached ? customSchemeId(cached.id) : DEFAULT_COLOR_SCHEME;
}

/** Puts the colours of a custom palette into the page, or takes them out again. `textContent`: never read as HTML. */
function applyPaletteStyle(cached: CachedPalette | undefined): void {
  let style = document.getElementById(CUSTOM_PALETTE_STYLE_ID);
  if (!cached) {
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement('style');
    style.id = CUSTOM_PALETTE_STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== cached.css) style.textContent = cached.css;
}

/** Sets `data-theme` and `data-color-theme` on <html> and the status bar colour (theme-color meta). */
export function applyTheme(
  pref: ThemePreference = getThemePreference(),
  scheme: SchemeChoice = getColorSchemeId(),
  cached: CachedPalette | undefined = getCachedPalette(),
): void {
  const custom = customPaletteId(scheme) !== undefined;
  applyPaletteStyle(custom ? cached : undefined);
  document.documentElement.setAttribute('data-theme', pref);
  document.documentElement.setAttribute('data-color-theme', custom ? CUSTOM_COLOR_THEME : scheme);
  const color = themeBarColor(resolvedScheme(pref), scheme, cached);
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
  applyManifest(pref, scheme, cached);
}

/**
 * Points `<link rel="manifest">` at the manifest of this scheme and mode (decision 235). Chrome reads it at its next
 * WebAPK update check and then colours the Android navigation bar. Only the file name changes; without a link
 * (dev server) nothing happens.
 */
function applyManifest(pref: ThemePreference, scheme: SchemeChoice, cached: CachedPalette | undefined): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const href = link?.getAttribute('href');
  if (!link || !href) return;
  link.setAttribute('href', href.replace(/[^/]*$/, manifestFileFor(scheme, resolvedScheme(pref), cached)));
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
    localStorage.removeItem(CUSTOM_PALETTE_STORAGE_KEY); // only the chosen palette is kept
  } catch {
    // not persisted, still applied for this session
  }
  applyTheme(getThemePreference(), id);
  listeners.forEach((l) => l());
}

/** Chooses a custom palette on this phone, or renews its colours after a change (`services/palettes.ts` derives them). */
export function setCustomPalette(cached: CachedPalette): void {
  const id = customSchemeId(cached.id);
  try {
    localStorage.setItem(CUSTOM_PALETTE_STORAGE_KEY, JSON.stringify(cached));
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, id);
  } catch {
    // not persisted, still applied for this session
  }
  applyTheme(getThemePreference(), id, cached);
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
  return useSyncExternalStore(subscribe, getThemePreference, getThemePreference);
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useColorSchemeId(): SchemeChoice {
  return useSyncExternalStore(subscribe, getColorSchemeId, getColorSchemeId);
}

/** Id and name of the custom palette in use, also when the palette itself has been deleted (decision 274). */
export function useCachedPalette(): CachedPalette | undefined {
  return useSyncExternalStore(subscribe, getCachedPalette, getCachedPalette);
}
