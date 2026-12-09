/**
 * Single source of truth for the app's name, colours, fonts and icon.
 * Everything visual (CSS variables, Tailwind theme, PWA manifest, splash screen)
 * is generated from this file. Change it here and nowhere else.
 *
 * IMPORTANT: the name is always written exactly "reciP" – never apply
 * text-transform to it.
 */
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
  /** Light mode tokens – style "B2 · Frisch & gedeckt". */
  light: {
    bg: '#FFFFFF',
    surface: '#F2F3EF',
    border: '#DEE1DA',
    divider: '#ECEEE9',
    text: '#2E3530',
    textMuted: '#66706A',
    accent: '#5E7D6A',
    onAccent: '#FFFFFF',
    accentSoft: '#E7ECE6',
    accentStrong: '#3F5A4A',
    nav: '#2E3530',
    navInactive: '#B7BDB8',
    highlight: '#F1E9DA',
    onHighlight: '#5C4D33',
    danger: '#A8463A',
    dangerSoft: '#F6E4E0',
    warning: '#7A5C16',
    warningSoft: '#F5EDD6',
  },
  /**
   * Dark mode tokens derived from the same hues (contrast ≥ 4.5:1 for text).
   * Deliberately a soft dark grey rather than near-black (feedback: "zu dunkel").
   */
  dark: {
    bg: '#1F2522',
    surface: '#2A312D',
    border: '#3E4742',
    divider: '#343C37',
    text: '#ECEFEB',
    textMuted: '#B0BAB3',
    accent: '#8DAF9A',
    onAccent: '#132019',
    accentSoft: '#304037',
    accentStrong: '#C1D8C9',
    nav: '#171C19',
    navInactive: '#87908A',
    highlight: '#3F382C',
    onHighlight: '#EBDDC2',
    danger: '#E8968A',
    dangerSoft: '#47302C',
    warning: '#E6C784',
    warningSoft: '#413829',
  },
  /** Backgrounds for recipes without an image (rotated / per cuisine). */
  placeholders: {
    light: ['#DDE3DA', '#E5E4D7', '#EDE5DA'],
    dark: ['#323B35', '#3B3A31', '#423A33'],
  },
  /** Alternative accents for a later theme switch. */
  altAccents: { dove: '#5D7489', terracotta: '#A8674F', olive: '#7A7A4E' },
  radius: { card: '22px', image: '18px', control: '16px', chip: '12px', nav: '24px' },
  /**
   * Colour scheme the app starts with until the user picks one in the settings
   * ("light" | "dark" | "system" = follow the phone).
   */
  defaultTheme: 'light',
  /** Theme colour for the browser UI and PWA splash screen (light; dark uses `dark.bg`). */
  themeColor: '#FFFFFF',
  backgroundColor: '#FFFFFF',
} as const;

export type BrandColors = { [K in keyof typeof brand.light]: string };

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

export type ThemePreference = 'light' | 'dark' | 'system';

/** localStorage key of the per-device theme choice (read synchronously before the first paint). */
export const THEME_STORAGE_KEY = 'recip.theme';

/** Browser/status bar colour for a resolved scheme. */
export const themeBarColor = (scheme: 'light' | 'dark') => (scheme === 'dark' ? brand.dark.bg : brand.light.bg);

/**
 * Renders the design tokens as CSS custom properties. Light is the base; dark applies
 * with `<html data-theme="dark">`, or with `data-theme="system"` when the phone is dark.
 */
export function brandCss(): string {
  const vars = (c: BrandColors, ph: readonly string[]) =>
    Object.entries(c)
      .map(([k, v]) => `--recip-${kebab(k)}:${v};`)
      .concat(ph.map((p, i) => `--recip-placeholder-${i + 1}:${p};`))
      .join('');
  const radii = Object.entries(brand.radius)
    .map(([k, v]) => `--recip-radius-${kebab(k)}:${v};`)
    .join('');
  const font = `--recip-font:${brand.font.family}, ${brand.font.fallback};`;
  const dark = `${vars(brand.dark, brand.placeholders.dark)}color-scheme:dark;`;
  return (
    `:root{${vars(brand.light, brand.placeholders.light)}${radii}${font}color-scheme:light;}` +
    `:root[data-theme="dark"]{${dark}}` +
    `@media (prefers-color-scheme: dark){:root[data-theme="system"]{${dark}}}`
  );
}

/**
 * Tiny inline script for index.html: applies the saved theme before the first paint
 * (no flash) and sets the matching status bar colour.
 */
export function themeBootScript(): string {
  return `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||${JSON.stringify(brand.defaultTheme)};` +
    `if(p!=='light'&&p!=='dark'&&p!=='system')p=${JSON.stringify(brand.defaultTheme)};` +
    `var d=p==='dark'||(p==='system'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);` +
    `document.documentElement.setAttribute('data-theme',p);` +
    `var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?${JSON.stringify(brand.dark.bg)}:${JSON.stringify(brand.light.bg)});` +
    `}catch(e){}})();`;
}

/**
 * App icon as SVG: a "P" on sage background with a small leaf.
 * `maskable` adds the safe-zone padding Android needs.
 * PNGs are generated with `pnpm icons` (scripts/generate-icons.mjs).
 */
export function brandIconSvg(opts: { maskable?: boolean; size?: number } = {}): string {
  const s = opts.size ?? 512;
  const bg = brand.light.accent;
  const fg = '#FFFFFF';
  const r = opts.maskable ? 0 : s * 0.22;
  const k = opts.maskable ? 0.72 : 0.92; // scale glyph into safe zone
  const t = (s * (1 - k)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
<rect width="${s}" height="${s}" rx="${r}" fill="${bg}"/>
<g transform="translate(${t} ${t}) scale(${(k * s) / 512})">
<path d="M176 400V128h96c52 0 88 32 88 82s-36 82-88 82h-40" fill="none" stroke="${fg}" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M330 370c0-42 30-70 74-74 2 44-28 74-74 74z" fill="${brand.light.accentSoft}"/>
</g></svg>`;
}
