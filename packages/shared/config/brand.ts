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
  description: 'Eure private Rezeptsammlung – offline, synchronisiert, zu zweit.',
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
  /** Dark mode tokens derived from the same hues (contrast ≥ 4.5:1 for text). */
  dark: {
    bg: '#161A18',
    surface: '#212724',
    border: '#343C37',
    divider: '#2A312D',
    text: '#E9ECE8',
    textMuted: '#A3ADA6',
    accent: '#86A893',
    onAccent: '#132019',
    accentSoft: '#26322B',
    accentStrong: '#B9D1C1',
    nav: '#0E110F',
    navInactive: '#7D867F',
    highlight: '#342E24',
    onHighlight: '#E8D9BC',
    danger: '#E0897C',
    dangerSoft: '#3A2522',
    warning: '#E0C07A',
    warningSoft: '#352E1E',
  },
  /** Backgrounds for recipes without an image (rotated / per cuisine). */
  placeholders: {
    light: ['#DDE3DA', '#E5E4D7', '#EDE5DA'],
    dark: ['#2A322C', '#33322A', '#3A332C'],
  },
  /** Alternative accents for a later theme switch. */
  altAccents: { dove: '#5D7489', terracotta: '#A8674F', olive: '#7A7A4E' },
  radius: { card: '22px', image: '18px', control: '16px', chip: '12px', nav: '24px' },
  /** Theme colour for the browser UI and PWA splash screen. */
  themeColor: '#FFFFFF',
  backgroundColor: '#FFFFFF',
} as const;

export type BrandColors = { [K in keyof typeof brand.light]: string };

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

/** Renders the design tokens as CSS custom properties (light + dark). */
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
  return (
    `:root{${vars(brand.light, brand.placeholders.light)}${radii}${font}color-scheme:light dark;}` +
    `@media (prefers-color-scheme: dark){:root{${vars(brand.dark, brand.placeholders.dark)}}}`
  );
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
