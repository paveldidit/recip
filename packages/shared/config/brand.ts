/**
 * Single source of truth for the app's name, colours, fonts and icon.
 * Everything visual (CSS variables, Tailwind theme, PWA manifest, splash screen)
 * is generated from this file. Change it here and nowhere else.
 *
 * IMPORTANT: the name is always written exactly "reciP" – never apply
 * text-transform to it.
 */

/** Design tokens of one scheme in one mode (light or dark). */
export interface BrandColors {
  bg: string;
  surface: string;
  border: string;
  divider: string;
  text: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentStrong: string;
  nav: string;
  navInactive: string;
  highlight: string;
  onHighlight: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
}

export type ColorSchemeGroup = 'natural' | 'plain' | 'bold';

export interface ColorScheme {
  id: string;
  group: ColorSchemeGroup;
  light: BrandColors;
  dark: BrandColors;
  /** Backgrounds for recipes without an image (rotated / per cuisine). */
  placeholders: { light: readonly [string, string, string]; dark: readonly [string, string, string] };
}

/**
 * Colour schemes, chosen per device in the settings (decision 76). Each has a light and a
 * dark variant; light/dark itself is a separate choice. Names are in i18n
 * (`settings.display.schemes`). Contrast: text ≥ 4.5:1 on bg/surface/accentSoft,
 * onAccent on accent ≥ 4.5:1 (checked in packages/shared/test/brand.test.ts).
 * Danger and warning colours are the same in every scheme.
 */
export const colorSchemes = [
  {
    id: 'forest',
    group: 'natural',
    light: {
      bg: '#FBFAF6',
      surface: '#F0EEE6',
      border: '#DDDACF',
      divider: '#E9E6DD',
      text: '#1F2A22',
      textMuted: '#5A6559',
      accent: '#3F6B4A',
      onAccent: '#FFFFFF',
      accentSoft: '#E1EADC',
      accentStrong: '#2B4C33',
      nav: '#223027',
      navInactive: '#A8B8AC',
      highlight: '#F2E2C2',
      onHighlight: '#5B4320',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#1B231E',
      surface: '#253029',
      border: '#3A473F',
      divider: '#2F3B34',
      text: '#ECF0EA',
      textMuted: '#AEBBB1',
      accent: '#86C095',
      onAccent: '#0F1D14',
      accentSoft: '#2D4233',
      accentStrong: '#BFE3C7',
      nav: '#121914',
      navInactive: '#88968C',
      highlight: '#463A24',
      onHighlight: '#F1DDB4',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#DCE5D6', '#E8E2CF', '#E9DDCB'],
      dark: ['#2E3B32', '#3A3829', '#3F362B'],
    },
  },
  {
    id: 'earth',
    group: 'natural',
    light: {
      bg: '#FFFBF6',
      surface: '#F5ECE2',
      border: '#E4D6C6',
      divider: '#EFE5DA',
      text: '#2B211A',
      textMuted: '#6A5A4D',
      accent: '#8A5A2B',
      onAccent: '#FFFFFF',
      accentSoft: '#F3E3D1',
      accentStrong: '#66401C',
      nav: '#2E241C',
      navInactive: '#C2B2A2',
      highlight: '#E3E8CB',
      onHighlight: '#47511C',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#241E19',
      surface: '#302822',
      border: '#4A3E35',
      divider: '#3B322B',
      text: '#F3ECE4',
      textMuted: '#C2B3A5',
      accent: '#E0A46A',
      onAccent: '#2A1707',
      accentSoft: '#45352A',
      accentStrong: '#F4CDA5',
      nav: '#18130F',
      navInactive: '#9A8B7E',
      highlight: '#353A22',
      onHighlight: '#DDE3B5',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#EEDCC6', '#E4E3C9', '#EDD3C2'],
      dark: ['#43352A', '#393A28', '#46322B'],
    },
  },
  {
    id: 'fjord',
    group: 'natural',
    light: {
      bg: '#F6FCFC',
      surface: '#E6F2F2',
      border: '#CCDFE0',
      divider: '#DDEBEC',
      text: '#132425',
      textMuted: '#4C6263',
      accent: '#016770',
      onAccent: '#FFFFFF',
      accentSoft: '#CCEDF0',
      accentStrong: '#04494F',
      nav: '#0A2B33',
      navInactive: '#9EBCC3',
      highlight: '#FFDED0',
      onHighlight: '#6E351A',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#141F20',
      surface: '#1C2C2C',
      border: '#304647',
      divider: '#253637',
      text: '#E9F1F2',
      textMuted: '#A8BEBF',
      accent: '#6DC5CA',
      onAccent: '#001D1F',
      accentSoft: '#0C4042',
      accentStrong: '#B2E4E6',
      nav: '#0B1515',
      navInactive: '#799596',
      highlight: '#4D3225',
      onHighlight: '#FED4C1',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#CAE6E7', '#EADECA', '#F5D9CD'],
      dark: ['#253B3C', '#3E3526', '#453128'],
    },
  },
  {
    id: 'graphite',
    group: 'plain',
    light: {
      bg: '#FFFFFF',
      surface: '#F3F4F5',
      border: '#E0E2E5',
      divider: '#ECEDEF',
      text: '#1B1E22',
      textMuted: '#5D636B',
      accent: '#2F3640',
      onAccent: '#FFFFFF',
      accentSoft: '#E8EAED',
      accentStrong: '#1B1E22',
      nav: '#1B1E22',
      navInactive: '#A3A9B1',
      highlight: '#E6ECF3',
      onHighlight: '#2E4157',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#1C1E21',
      surface: '#26292D',
      border: '#3C4046',
      divider: '#30343A',
      text: '#EEF0F2',
      textMuted: '#B0B5BC',
      accent: '#D5DAE0',
      onAccent: '#16181B',
      accentSoft: '#33373C',
      accentStrong: '#F4F5F7',
      nav: '#131416',
      navInactive: '#8A9098',
      highlight: '#2C3541',
      onHighlight: '#D3DEEA',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#E4E6E9', '#DDE3EA', '#E9E7E3'],
      dark: ['#30343A', '#2D3540', '#383633'],
    },
  },
  {
    id: 'dove',
    group: 'plain',
    light: {
      bg: '#FFFFFF',
      surface: '#F1F4F7',
      border: '#DCE2E8',
      divider: '#E9EDF1',
      text: '#1E2731',
      textMuted: '#5A6573',
      accent: '#44617D',
      onAccent: '#FFFFFF',
      accentSoft: '#E2E9F0',
      accentStrong: '#2E4760',
      nav: '#1F2933',
      navInactive: '#A6B2BF',
      highlight: '#F2ECE1',
      onHighlight: '#5A4B32',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#1D2227',
      surface: '#272D33',
      border: '#3D4650',
      divider: '#313840',
      text: '#EDF1F5',
      textMuted: '#AFBAC6',
      accent: '#9DB8D3',
      onAccent: '#11202E',
      accentSoft: '#2F3B47',
      accentStrong: '#CFE0F0',
      nav: '#14181C',
      navInactive: '#8794A1',
      highlight: '#3A342A',
      onHighlight: '#E6DCC6',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#DFE6ED', '#E7E5DF', '#E3E1EA'],
      dark: ['#2F3A45', '#39362F', '#35333F'],
    },
  },
  {
    id: 'linen',
    group: 'plain',
    light: {
      bg: '#F9F6F0',
      surface: '#F1EBE0',
      border: '#DDD3C3',
      divider: '#E9E1D4',
      text: '#261F15',
      textMuted: '#62594D',
      accent: '#443B32',
      onAccent: '#FFFFFF',
      accentSoft: '#E9DECE',
      accentStrong: '#29231B',
      nav: '#2A2620',
      navInactive: '#C1B4A0',
      highlight: '#D5EAF7',
      onHighlight: '#274C61',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#211C15',
      surface: '#2D271E',
      border: '#484032',
      divider: '#393227',
      text: '#F2EFE9',
      textMuted: '#C1B8A9',
      accent: '#E1D6C2',
      onAccent: '#221601',
      accentSoft: '#3D372E',
      accentStrong: '#DFD8CC',
      nav: '#16120C',
      navInactive: '#988D7B',
      highlight: '#273C49',
      onHighlight: '#C5E3F5',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#E9DECE', '#D5E2EA', '#EBDCD9'],
      dark: ['#3D3529', '#2E383E', '#3F3431'],
    },
  },
  {
    id: 'raspberry',
    group: 'bold',
    light: {
      bg: '#FFF8F9',
      surface: '#FCEAF0',
      border: '#F0D2DD',
      divider: '#F7E2E9',
      text: '#2A1420',
      textMuted: '#6E4E5E',
      accent: '#B4236A',
      onAccent: '#FFFFFF',
      accentSoft: '#FADDEA',
      accentStrong: '#86174F',
      nav: '#3A1430',
      navInactive: '#D9A8C5',
      highlight: '#C9F0EA',
      onHighlight: '#0C5049',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#22161D',
      surface: '#2E1F28',
      border: '#4D3341',
      divider: '#3B2832',
      text: '#F8ECF2',
      textMuted: '#CDB0BF',
      accent: '#F27AB0',
      onAccent: '#2B0818',
      accentSoft: '#48283A',
      accentStrong: '#FFC4DE',
      nav: '#170D13',
      navInactive: '#A57F93',
      highlight: '#163D39',
      onHighlight: '#A8EDE3',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#F8D6E3', '#CFEDE7', '#FBE2CF'],
      dark: ['#4A2A3B', '#1E413C', '#4A3424'],
    },
  },
  {
    id: 'cobalt',
    group: 'bold',
    light: {
      bg: '#F7F9FF',
      surface: '#E9EFFD',
      border: '#D2DCF6',
      divider: '#E2E8FA',
      text: '#131A33',
      textMuted: '#4F5876',
      accent: '#2449C9',
      onAccent: '#FFFFFF',
      accentSoft: '#DCE4FC',
      accentStrong: '#19338F',
      nav: '#142159',
      navInactive: '#A6B4E8',
      highlight: '#FFE98A',
      onHighlight: '#574400',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#121830',
      surface: '#1C2442',
      border: '#33406A',
      divider: '#262F52',
      text: '#EEF1FF',
      textMuted: '#B2BCDD',
      accent: '#8FA8FF',
      onAccent: '#0B1438',
      accentSoft: '#27325C',
      accentStrong: '#C9D5FF',
      nav: '#0B1024',
      navInactive: '#7F8BB5',
      highlight: '#4A3F0A',
      onHighlight: '#FFE27A',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#D6E0FB', '#FFF0B3', '#E2DBFA'],
      dark: ['#263461', '#4A410F', '#352B5E'],
    },
  },
  {
    id: 'violet',
    group: 'bold',
    light: {
      bg: '#FBF9FE',
      surface: '#F1EDFA',
      border: '#DED6ED',
      divider: '#EAE5F6',
      text: '#231D2F',
      textMuted: '#605871',
      accent: '#6A37BF',
      onAccent: '#FFFFFF',
      accentSoft: '#E7E1FE',
      accentStrong: '#4C238E',
      nav: '#2E174D',
      navInactive: '#BAAFD3',
      highlight: '#D0F4AD',
      onHighlight: '#375116',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#1F1A27',
      surface: '#2B2536',
      border: '#443C54',
      divider: '#352F42',
      text: '#F1EEF8',
      textMuted: '#BCB4CE',
      accent: '#BF9FF9',
      onAccent: '#1C122C',
      accentSoft: '#3E2E59',
      accentStrong: '#DFD0FF',
      nav: '#14101B',
      navInactive: '#9388A8',
      highlight: '#2F3F1C',
      onHighlight: '#C6ED9F',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#E4DAFA', '#D3E8BF', '#F6D5E3'],
      dark: ['#3A324A', '#2D3C1C', '#462F39'],
    },
  },
  {
    id: 'tangerine',
    group: 'bold',
    light: {
      bg: '#FFF9F5',
      surface: '#F9ECE5',
      border: '#EBD6C9',
      divider: '#F4E5DB',
      text: '#2C1C12',
      textMuted: '#6E5849',
      accent: '#BB4F0C',
      onAccent: '#FFFFFF',
      accentSoft: '#FFDECF',
      accentStrong: '#8F3B07',
      nav: '#3B1D13',
      navInactive: '#D1AC9F',
      highlight: '#C5EEFF',
      onHighlight: '#025066',
      danger: '#A8463A',
      dangerSoft: '#F6E4E0',
      warning: '#7A5C16',
      warningSoft: '#F5EDD6',
    },
    dark: {
      bg: '#261A12',
      surface: '#33251B',
      border: '#513C2E',
      divider: '#402F23',
      text: '#F7EDE8',
      textMuted: '#CBB4A5',
      accent: '#FD9F5B',
      onAccent: '#291101',
      accentSoft: '#502F17',
      accentStrong: '#FFCEAD',
      nav: '#1A100A',
      navInactive: '#A48875',
      highlight: '#183F4D',
      onHighlight: '#B1E8FE',
      danger: '#E8968A',
      dangerSoft: '#47302C',
      warning: '#E6C784',
      warningSoft: '#413829',
    },
    placeholders: {
      light: ['#FED7B8', '#C4E6F4', '#ECE0B3'],
      dark: ['#4C2F16', '#203B45', '#40360F'],
    },
  },
] as const satisfies readonly ColorScheme[];

/**
 * Round, fully coloured symbols on "Mehr" (decision 175): background and symbol colour per tone.
 * `highlight` is inverted (dark circle in light mode, light circle in dark mode) so that it is as
 * strong as the other two. Used by apps/web/src/features/more (Tailwind classes there must match);
 * the contrast of every pair is tested in all schemes (test/brand.test.ts).
 */
export const navToneTokens = {
  accent: { bg: 'accent', fg: 'onAccent' },
  highlight: { bg: 'onHighlight', fg: 'highlight' },
  warning: { bg: 'warning', fg: 'warningSoft' },
} as const satisfies Record<string, { bg: keyof BrandColors; fg: keyof BrandColors }>;

export type ColorSchemeId = (typeof colorSchemes)[number]['id'];

/** Scheme the app starts with until the user picks one. */
export const DEFAULT_COLOR_SCHEME: ColorSchemeId = 'forest';

/** localStorage key of the per-device scheme choice (read before the first paint, like the theme). */
export const COLOR_SCHEME_STORAGE_KEY = 'recip.colorScheme';

export function isColorSchemeId(v: unknown): v is ColorSchemeId {
  return colorSchemes.some((c) => c.id === v);
}

/**
 * Custom palettes (decision 273): the stored choice is `custom:<id>`, the page gets `data-color-theme="custom"` and one
 * extra `<style>` with the derived colours. The finished CSS is kept in localStorage, so the first paint needs neither the
 * database nor the derivation (`domain/palette`).
 */
const CUSTOM_PREFIX = 'custom:';
export type CustomSchemeId = `custom:${string}`;
/** What a phone can have chosen: a fixed scheme or a custom palette. */
export type SchemeChoice = ColorSchemeId | CustomSchemeId;
export const CUSTOM_COLOR_THEME = 'custom';
export const CUSTOM_PALETTE_STYLE_ID = 'custom-palette';
export const CUSTOM_PALETTE_STORAGE_KEY = 'recip.customPalette';
export const customSchemeSelector = `:root[data-color-theme="${CUSTOM_COLOR_THEME}"]`;

export const customSchemeId = (paletteId: string): CustomSchemeId => `${CUSTOM_PREFIX}${paletteId}`;

/** Palette id of a stored choice; `undefined` for fixed schemes and unknown values. */
export function customPaletteId(stored: string | null | undefined): string | undefined {
  return stored?.startsWith(CUSTOM_PREFIX) ? stored.slice(CUSTOM_PREFIX.length) || undefined : undefined;
}

/** The chosen custom palette, ready to apply. Pairs are [light, dark]. */
export interface CachedPalette {
  id: string;
  name: string;
  css: string;
  bars: [string, string];
  manifests: [string, string];
}

/** Reads the stored palette; `undefined` when missing, broken or of another palette. `themeBootScript()` does the same inline. */
export function parseCachedPalette(raw: string | null, paletteId: string | undefined): CachedPalette | undefined {
  if (!raw || !paletteId) return undefined;
  try {
    const p = JSON.parse(raw) as Partial<CachedPalette> | null;
    return p && p.id === paletteId && p.css && p.bars && p.manifests ? { ...(p as CachedPalette), name: String(p.name ?? '') } : undefined;
  } catch {
    return undefined;
  }
}

export function getColorScheme(id: string | null | undefined): ColorScheme {
  return colorSchemes.find((c) => c.id === id) ?? colorSchemes.find((c) => c.id === DEFAULT_COLOR_SCHEME)!;
}

const defaultScheme = getColorScheme(DEFAULT_COLOR_SCHEME);

/**
 * Web app manifests (decision 235). Besides the standard manifest (colours of the default scheme, light) the build
 * writes one variant per scheme and mode that differs only in `theme_color` / `background_color`. The boot script
 * points `<link rel="manifest">` at the variant of the device's choice, so Chrome's next WebAPK update colours the
 * Android navigation bar like the app.
 */
export const MANIFEST_FILE = 'manifest.webmanifest';

export const manifestFileName = (scheme: ColorSchemeId, mode: 'light' | 'dark') => `manifest-${scheme}-${mode}.webmanifest`;

/**
 * Manifest file for a stored scheme value and the resolved mode. Nothing stored = default scheme (as the app
 * colours itself); an unknown value = the standard manifest. A custom palette brings its files along (`cached`); without
 * them the app shows the default scheme, so its manifest is used. `themeBootScript()` does the same inline.
 */
export function manifestFileFor(stored: string | null, mode: 'light' | 'dark', cached?: CachedPalette): string {
  const custom = customPaletteId(stored);
  if (custom && cached?.id === custom) return cached.manifests[mode === 'dark' ? 1 : 0];
  if (stored === null || custom) return manifestFileName(DEFAULT_COLOR_SCHEME, mode);
  return isColorSchemeId(stored) ? manifestFileName(stored, mode) : MANIFEST_FILE;
}

export const brand = {
  /** Display name. Exact spelling: lower-case "reci", upper-case "P". */
  name: 'reciP',
  /** The part of the wordmark that may be highlighted (accent colour). */
  wordmark: { base: 'reci', highlight: 'P' },
  description: 'Private Rezeptsammlung mit Einkaufsliste.',
  lang: 'de',
  font: {
    family: "'Plus Jakarta Sans'",
    fallback: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  /** Tokens of the default scheme (fallback before a scheme is chosen; tests). */
  light: defaultScheme.light,
  dark: defaultScheme.dark,
  placeholders: defaultScheme.placeholders,
  /** App icon colours (fixed, independent of the chosen scheme). */
  icon: { background: '#5E7D6A', leaf: '#E7ECE6' },
  radius: { card: '22px', image: '18px', control: '16px', chip: '12px', nav: '24px' },
  /**
   * Colour scheme the app starts with until the user picks one in the settings
   * ("light" | "dark" | "system" = follow the phone).
   */
  defaultTheme: 'light',
  /**
   * `theme_color` / `background_color` of the standard manifest and the initial `<meta name="theme-color">`: the app
   * background of the default scheme in light mode. Chrome colours the Android navigation bar of the installed app
   * with the manifest's `theme_color` (the runtime meta only reaches the status bar), so the build also writes one
   * manifest per scheme and mode and the boot script picks the one of this device (decisions 94, 235). The standard
   * manifest is the fallback for unknown values and the dev server.
   */
  themeColor: defaultScheme.light.bg,
  backgroundColor: defaultScheme.light.bg,
} as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

export type ThemePreference = 'light' | 'dark' | 'system';

/** localStorage key of the per-device theme choice (read synchronously before the first paint). */
export const THEME_STORAGE_KEY = 'recip.theme';

/** Browser/status bar colour for a resolved mode and colour scheme (a custom palette brings its colours along). */
export function themeBarColor(mode: 'light' | 'dark', scheme: string | null = DEFAULT_COLOR_SCHEME, cached?: CachedPalette): string {
  const custom = customPaletteId(scheme);
  if (custom && cached?.id === custom) return cached.bars[mode === 'dark' ? 1 : 0];
  return getColorScheme(scheme)[mode].bg;
}

type SchemeTokens = Pick<ColorScheme, 'light' | 'dark' | 'placeholders'>;

/** The CSS variables of one mode, also usable as an inline style (preview of a palette). */
export function schemeVars(colors: BrandColors, placeholders: readonly string[]): Record<string, string> {
  return Object.fromEntries([
    ...Object.entries(colors).map(([k, v]) => [`--recip-${kebab(k)}`, v] as const),
    ...placeholders.map((p, i) => [`--recip-placeholder-${i + 1}`, p] as const),
  ]);
}

const cssVars = (c: BrandColors, ph: readonly string[]) =>
  Object.entries(schemeVars(c, ph))
    .map(([k, v]) => `${k}:${v};`)
    .join('');
const lightCss = (c: SchemeTokens) => `${cssVars(c.light, c.placeholders.light)}color-scheme:light;`;
const darkCss = (c: SchemeTokens) => `${cssVars(c.dark, c.placeholders.dark)}color-scheme:dark;`;

/** The rules of one scheme: light, dark and "follow the phone". Used for fixed schemes and custom palettes. */
export function schemeCss(selector: string, scheme: SchemeTokens): string {
  return (
    `${selector}{${lightCss(scheme)}}` +
    `${selector}[data-theme="dark"]{${darkCss(scheme)}}` +
    `@media (prefers-color-scheme: dark){${selector}[data-theme="system"]{${darkCss(scheme)}}}`
  );
}

/**
 * Renders the design tokens as CSS custom properties. The default scheme in light is the
 * base. `<html data-color-theme="…">` picks a scheme, `data-theme="dark"` (or "system"
 * while the phone is dark) its dark variant. Specificity: scheme+mode (0,3,0) beats
 * scheme (0,2,0) beats base.
 */
export function brandCss(): string {
  const radii = Object.entries(brand.radius)
    .map(([k, v]) => `--recip-radius-${kebab(k)}:${v};`)
    .join('');
  const font = `--recip-font:${brand.font.family}, ${brand.font.fallback};`;
  const css =
    `:root{${lightCss(defaultScheme)}${radii}${font}}` +
    `:root[data-theme="dark"]{${darkCss(defaultScheme)}}` +
    `@media (prefers-color-scheme: dark){:root[data-theme="system"]{${darkCss(defaultScheme)}}}`;
  return css + colorSchemes.map((c) => schemeCss(`:root[data-color-theme="${c.id}"]`, c)).join('');
}

/**
 * Tiny inline script for index.html: applies the saved theme and colour scheme before the
 * first paint (no flash), sets the matching status bar colour and points `<link rel="manifest">`
 * at the matching manifest variant (decision 235). Must run after that link (vite.config.ts).
 * A custom palette comes finished from localStorage (decision 273); if that copy is missing, broken or of another
 * palette, the default scheme is shown until the app has read the database.
 */
export function themeBootScript(): string {
  const bars = Object.fromEntries(colorSchemes.map((c) => [c.id, [c.light.bg, c.dark.bg]]));
  return `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||${JSON.stringify(brand.defaultTheme)};` +
    `if(p!=='light'&&p!=='dark'&&p!=='system')p=${JSON.stringify(brand.defaultTheme)};` +
    `var b=${JSON.stringify(bars)};var r=localStorage.getItem(${JSON.stringify(COLOR_SCHEME_STORAGE_KEY)});var c=b[r]?r:${JSON.stringify(DEFAULT_COLOR_SCHEME)};` +
    // custom palette, same rule as parseCachedPalette(); textContent, never HTML
    `var u=!!r&&r.indexOf(${JSON.stringify(CUSTOM_PREFIX)})===0&&r.length>${CUSTOM_PREFIX.length},k=null;` +
    `if(u)try{var q=JSON.parse(localStorage.getItem(${JSON.stringify(CUSTOM_PALETTE_STORAGE_KEY)}));` +
    `if(q&&q.id===r.slice(${CUSTOM_PREFIX.length})&&q.css&&q.bars&&q.manifests){` +
    `var s=document.createElement('style');s.id=${JSON.stringify(CUSTOM_PALETTE_STYLE_ID)};s.textContent=q.css;document.head.appendChild(s);k=q}}catch(e){}` +
    `var d=p==='dark'||(p==='system'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);` +
    `document.documentElement.setAttribute('data-theme',p);document.documentElement.setAttribute('data-color-theme',k?${JSON.stringify(CUSTOM_COLOR_THEME)}:c);` +
    `var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',(k?k.bars:b[c])[d?1:0]);` +
    // manifest variant (decision 235), same rule as manifestFileFor(); the link exists in the built index.html
    `var f=k?k.manifests[d?1:0]:r===null||u||b[r]?'manifest-'+c+'-'+(d?'dark':'light')+'.webmanifest':${JSON.stringify(MANIFEST_FILE)};` +
    `var l=document.querySelector('link[rel="manifest"]');if(l)l.setAttribute('href',(l.getAttribute('href')||'').replace(/[^/]*$/,f));` +
    `}catch(e){}})();`;
}

/**
 * The web app manifest, defined once (decision 235). `vite.config.ts` passes `webManifest(base)` to VitePWA as the
 * standard manifest and writes `manifestVariants(base)` next to it. Icon paths are relative to the manifest file,
 * which lies next to index.html.
 */
export function webManifest(base: string, colors: { theme: string; background: string } = { theme: brand.themeColor, background: brand.backgroundColor }) {
  return {
    id: base,
    name: brand.name,
    short_name: brand.name,
    description: brand.description,
    lang: brand.lang,
    start_url: base,
    scope: base,
    display: 'standalone' as const,
    orientation: 'portrait' as const,
    theme_color: colors.theme,
    background_color: colors.background,
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Android: "Teilen → reciP" for links and images. The POST is answered by the
    // service worker (public/share-target-sw.js), which redirects to ?share-target=1&…
    share_target: {
      action: `${base}share-target`,
      method: 'POST' as const,
      enctype: 'multipart/form-data',
      params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'images', accept: ['image/*'] }] },
    },
  };
}

export type WebManifest = ReturnType<typeof webManifest>;

/** One manifest per colour scheme and mode; only `theme_color` / `background_color` differ (= `bg` of the scheme). */
export function manifestVariants(base: string): { scheme: ColorSchemeId; mode: 'light' | 'dark'; fileName: string; manifest: WebManifest }[] {
  return colorSchemes.flatMap((c) =>
    (['light', 'dark'] as const).map((mode) => ({
      scheme: c.id,
      mode,
      fileName: manifestFileName(c.id, mode),
      manifest: webManifest(base, { theme: c[mode].bg, background: c[mode].bg }),
    })),
  );
}

/**
 * App icon as SVG: a "P" on sage background with a small leaf.
 * `maskable` adds the safe-zone padding Android needs.
 * PNGs are generated with `pnpm icons` (scripts/generate-icons.mjs).
 */
export function brandIconSvg(opts: { maskable?: boolean; size?: number } = {}): string {
  const s = opts.size ?? 512;
  const bg = brand.icon.background;
  const fg = '#FFFFFF';
  const r = opts.maskable ? 0 : s * 0.22;
  const k = opts.maskable ? 0.72 : 0.92; // scale glyph into safe zone
  const t = (s * (1 - k)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
<rect width="${s}" height="${s}" rx="${r}" fill="${bg}"/>
<g transform="translate(${t} ${t}) scale(${(k * s) / 512})">
<path d="M176 400V128h96c52 0 88 32 88 82s-36 82-88 82h-40" fill="none" stroke="${fg}" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M330 370c0-42 30-70 74-74 2 44-28 74-74 74z" fill="${brand.icon.leaf}"/>
</g></svg>`;
}
