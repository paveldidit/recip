import { schemeCss, customSchemeSelector, type CachedPalette } from '../../../config/brand';
import { isHexColor } from './color';
import { derivePalette, nearestManifestFile, type PaletteColors, type PaletteLightMode } from './derive';

/** Both phones together (decision 274). */
export const MAX_PALETTES = 12;
export const MAX_PALETTE_NAME = 24;

/** A stored palette: only what the person chose, never the derived colours. */
export interface PaletteValue extends PaletteColors {
  name: string;
  order: number;
}

/** Cuts a name to the allowed length without splitting an emoji. */
export function clipPaletteName(name: string): string {
  return [...name].slice(0, MAX_PALETTE_NAME).join('');
}

/**
 * Checks a stored value, which may come from the other phone or a newer version: an invalid main colour gives
 * `undefined` (palette not shown), an invalid other colour counts as "suggestion". A missing name is ''.
 */
export function parsePaletteValue(value: unknown): PaletteValue | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Record<string, unknown>;
  if (!isHexColor(v.main)) return undefined;
  const out: PaletteValue = {
    name: typeof v.name === 'string' ? clipPaletteName(v.name.trim()) : '',
    main: v.main.toUpperCase(),
    order: typeof v.order === 'number' && Number.isFinite(v.order) ? v.order : 0,
  };
  for (const k of ['second', 'base', 'nav'] as const) {
    const color = v[k];
    if (isHexColor(color)) out[k] = color.toUpperCase();
  }
  const modes: PaletteLightMode[] = ['darken', 'surface'];
  const mode = modes.find((m) => m === v.lightMode);
  if (mode) out.lightMode = mode;
  return out;
}

/** What the phone keeps in localStorage to start in these colours without the database (decision 273). */
export function buildCachedPalette(id: string, palette: PaletteColors & { name: string }): CachedPalette {
  const scheme = derivePalette(palette);
  return {
    id,
    name: palette.name,
    css: schemeCss(customSchemeSelector, scheme),
    bars: [scheme.light.bg, scheme.dark.bg],
    manifests: [nearestManifestFile(scheme.light.bg, 'light'), nearestManifestFile(scheme.dark.bg, 'dark')],
  };
}
