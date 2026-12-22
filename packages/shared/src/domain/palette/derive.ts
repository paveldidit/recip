import { colorSchemes, DEFAULT_COLOR_SCHEME, getColorScheme, manifestFileName, type BrandColors, type ColorScheme } from '../../../config/brand';
import { clamp, colorDistance, contrastRatio, hexToOklch, oklchToHex } from './color';

/** The colours a person can choose; everything else follows from them (decision 271). */
export interface PaletteColors {
  /** Buttons, active tabs. */
  main: string;
  /** Round symbols on "Mehr", marks. Missing = suggestion. */
  second?: string;
  /** Tint of pages and boxes: only hue and strength count. Missing = suggestion. */
  base?: string;
  /** Bottom bar. Missing = suggestion. */
  nav?: string;
  /** Only for a main colour that is too bright for light pages (decision 272). Missing = darken. */
  lightMode?: PaletteLightMode;
}

export type PaletteLightMode = 'darken' | 'surface';
export type PaletteSideColor = 'second' | 'base' | 'nav';
export type PaletteScheme = Pick<ColorScheme, 'light' | 'dark' | 'placeholders'>;

/** Ratios are met with a small reserve, so rounding never drops below the limit. */
const RESERVE = 0.05;
const MAX_STEPS = 110;
const WHITE = '#FFFFFF';

type Need = readonly [other: string, ratio: number];

/** Moves only the lightness, step by step, until the colour reaches every contrast in `needs`. */
function fit(l: number, c: number, h: number, step: number, needs: readonly Need[]): string {
  let hex = '';
  for (let i = 0; i < MAX_STEPS; i++) {
    hex = oklchToHex(clamp(l, 0, 1), c, h);
    if (l < 0 || l > 1 || needs.every(([other, ratio]) => contrastRatio(hex, other) >= ratio + RESERVE)) return hex;
    l += step;
  }
  return hex;
}

/** Danger and warning are the same in every scheme (decision 76). */
function fixedColors(mode: 'light' | 'dark'): Pick<BrandColors, 'danger' | 'dangerSoft' | 'warning' | 'warningSoft'> {
  const { danger, dangerSoft, warning, warningSoft } = getColorScheme(DEFAULT_COLOR_SCHEME)[mode];
  return { danger, dangerSoft, warning, warningSoft };
}

/** Too bright for buttons on light pages (yellow, very light tones): the person chooses what happens (decision 272). */
export function isBrightMain(main: string): boolean {
  const { l, c } = hexToOklch(main);
  return l > 0.72 && c > 0.05;
}

/** True when the bright main colour fills areas and the buttons are dark instead. */
export function usesMainAsSurface(colors: Pick<PaletteColors, 'main' | 'lightMode'>): boolean {
  return colors.lightMode === 'surface' && isBrightMain(colors.main);
}

/** Suggestions for the three other colours. */
export function suggestPaletteColors(main: string): Record<PaletteSideColor, string> {
  const { c, h } = hexToOklch(main);
  const gray = c < 0.03;
  return {
    second: oklchToHex(0.86, gray ? 0.03 : 0.1, (h + (gray ? 0 : 150)) % 360),
    base: oklchToHex(0.8, Math.min(c * 0.6, 0.08), h),
    nav: oklchToHex(0.28, Math.min(c * 0.45, 0.09), h),
  };
}

/**
 * Derives a whole scheme (18 colours per mode + placeholders) from the chosen colours. Hue and, where possible, strength
 * come from the person; the lightness follows the steps of the fixed schemes and moves until every contrast is met.
 */
export function derivePalette(colors: PaletteColors): PaletteScheme {
  const suggested = suggestPaletteColors(colors.main);
  const asSurface = usesMainAsSurface(colors);
  const main = hexToOklch(colors.main);
  const second = hexToOklch(colors.second ?? suggested.second);
  const baseRaw = hexToOklch(colors.base ?? suggested.base);
  const base = { h: baseRaw.h, c: Math.min(baseRaw.c, 0.16) };
  const nav = hexToOklch(colors.nav ?? suggested.nav);

  const light = (): BrandColors => {
    const fixed = fixedColors('light');
    const onPages: Need[] = [
      [fixed.danger, 4.5],
      [fixed.warning, 4.5],
    ];
    const bg = fit(base.c < 0.008 ? 1 : 0.986, base.c * 0.07, base.h, 0.004, onPages);
    const surface = fit(0.953, base.c * 0.17, base.h, 0.004, onPages);
    const readable: Need[] = [
      [bg, 4.5],
      [surface, 4.5],
    ];
    const text = fit(0.25, Math.min(base.c * 0.3, 0.04), base.h, -0.01, [[surface, 7]]);
    const accent = fit(asSurface ? 0.34 : Math.min(main.l, 0.62), asSurface ? 0.035 : main.c, main.h, -0.006, [...readable, [WHITE, 4.5]]);
    const accentSoft = fit(asSurface ? 0.915 : 0.923, asSurface ? Math.min(main.c * 0.75, 0.13) : Math.min(main.c * 0.24, 0.055), main.h, 0.004, [
      [accent, 3],
      [text, 4.5],
    ]);
    const navBar = fit(clamp(nav.l, 0.2, 0.42), Math.min(nav.c, 0.13), nav.h, -0.01, [[WHITE, 8]]);
    const highlight = oklchToHex(0.925, Math.min(second.c * 0.65, 0.15), second.h);
    return {
      bg,
      surface,
      border: oklchToHex(0.89, base.c * 0.26, base.h),
      divider: oklchToHex(0.931, base.c * 0.19, base.h),
      text,
      textMuted: fit(0.485, Math.min(base.c * 0.3, 0.045), base.h, -0.01, readable),
      accent,
      onAccent: WHITE,
      accentSoft,
      accentStrong: fit(Math.max(hexToOklch(accent).l - 0.1, 0.2), asSurface ? 0.03 : main.c * 0.85, main.h, -0.01, [...readable, [accentSoft, 4.5]]),
      nav: navBar,
      navInactive: fit(0.775, Math.min(nav.c * 0.7, 0.075), nav.h, 0.01, [[navBar, 4.5]]),
      highlight,
      onHighlight: fit(0.4, Math.min(second.c * 0.7, 0.13), second.h, -0.01, [
        [highlight, 4.5],
        [surface, 3],
      ]),
      ...fixed,
    };
  };

  const dark = (): BrandColors => {
    const fixed = fixedColors('dark');
    const onPages: Need[] = [
      [fixed.danger, 4.5],
      [fixed.warning, 4.5],
    ];
    const bg = fit(0.23, Math.min(base.c * 0.22, 0.045), base.h, -0.005, onPages);
    const surface = fit(0.28, Math.min(base.c * 0.27, 0.055), base.h, -0.005, onPages);
    const readable: Need[] = [
      [bg, 4.5],
      [surface, 4.5],
    ];
    const text = fit(0.953, Math.min(base.c * 0.1, 0.018), base.h, 0.005, [[surface, 7]]);
    const accent = fit(clamp(main.l, 0.75, 0.9), Math.min(main.c, 0.17), main.h, 0.006, readable);
    const accentSoft = fit(0.34, Math.min(main.c * 0.42, 0.075), main.h, -0.005, [
      [accent, 3],
      [text, 4.5],
    ]);
    const navBar = oklchToHex(0.185, Math.min(nav.c * 0.4, 0.042), nav.h);
    const highlight = oklchToHex(0.35, Math.min(second.c * 0.45, 0.075), second.h);
    return {
      bg,
      surface,
      border: oklchToHex(0.378, Math.min(base.c * 0.36, 0.07), base.h),
      divider: oklchToHex(0.322, Math.min(base.c * 0.3, 0.06), base.h),
      text,
      textMuted: fit(0.785, Math.min(base.c * 0.25, 0.045), base.h, 0.01, readable),
      accent,
      onAccent: fit(0.21, Math.min(main.c * 0.4, 0.06), main.h, -0.01, [[accent, 4.5]]),
      accentSoft,
      accentStrong: fit(0.885, Math.min(main.c * 0.55, 0.08), main.h, 0.005, [...readable, [accentSoft, 4.5]]),
      nav: navBar,
      navInactive: fit(0.65, Math.min(nav.c * 0.6, 0.065), nav.h, 0.01, [[navBar, 4.5]]),
      highlight,
      onHighlight: fit(0.9, Math.min(second.c * 0.7, 0.125), second.h, 0.005, [
        [highlight, 4.5],
        [surface, 3],
      ]),
      ...fixed,
    };
  };

  const placeholders = (l: number): [string, string, string] => {
    const one = (x: { c: number; h: number }) => oklchToHex(l, Math.min(x.c * 0.35, 0.055), x.h);
    return [one(main), one(second), one(base)];
  };
  return { light: light(), dark: dark(), placeholders: { light: placeholders(0.905), dark: placeholders(0.335) } };
}

/** What reciP did with the main colour, for the note on the editor page. */
export interface MainColorNotes {
  /** Offer the choice between darkening and using the colour for areas. */
  bright: boolean;
  /** Buttons are visibly different from the chosen colour on light / dark pages. */
  changedInLight: boolean;
  changedInDark: boolean;
  /** Close to the red used for deleting and errors. */
  likeDanger: boolean;
}

export function mainColorNotes(colors: Pick<PaletteColors, 'main'>, scheme: PaletteScheme): MainColorNotes {
  return {
    bright: isBrightMain(colors.main),
    changedInLight: colorDistance(colors.main, scheme.light.accent) > 0.06,
    changedInDark: colorDistance(colors.main, scheme.dark.accent) > 0.06,
    likeDanger: colorDistance(scheme.light.accent, scheme.light.danger) < 0.1,
  };
}

/**
 * Manifest file for a derived background: the variant of the fixed scheme whose background looks most alike. Manifests
 * are files on the server, a custom one cannot be made at runtime (decisions 94, 273).
 */
export function nearestManifestFile(bg: string, mode: 'light' | 'dark'): string {
  const nearest = [...colorSchemes].sort((a, b) => colorDistance(a[mode].bg, bg) - colorDistance(b[mode].bg, bg))[0]!;
  return manifestFileName(nearest.id, mode);
}
