import { navToneTokens, type BrandColors } from '../config/brand';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** [foreground, background, minimum ratio] as the app combines them; for fixed schemes and custom palettes. */
export const contrastPairs: [keyof BrandColors | 'white', keyof BrandColors, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'accentSoft', 4.5],
  ['textMuted', 'bg', 4.5],
  ['textMuted', 'surface', 4.5],
  ['accentStrong', 'bg', 4.5],
  ['accentStrong', 'surface', 4.5],
  ['accentStrong', 'accentSoft', 4.5],
  ['onAccent', 'accent', 4.5],
  ['accent', 'bg', 4.5],
  ['accent', 'accentSoft', 3],
  ['onHighlight', 'highlight', 4.5],
  ['danger', 'bg', 4.5],
  ['danger', 'surface', 4.5],
  ['danger', 'dangerSoft', 4.5],
  ['warning', 'bg', 4.5],
  ['warning', 'surface', 4.5],
  ['warning', 'warningSoft', 4.5],
  ['white', 'nav', 4.5],
  ['navInactive', 'nav', 4.5],
  ['bg', 'danger', 4.5],
];

/** Pairs below their minimum, readable for the test output. */
export function lowContrast(t: BrandColors): string[] {
  return contrastPairs
    .map(([f, b, min]) => ({ f, b, min, v: contrast(f === 'white' ? '#FFFFFF' : t[f], t[b]) }))
    .filter((p) => p.v < p.min)
    .map((p) => `${p.f} on ${p.b}: ${p.v.toFixed(2)}`);
}

/** "Mehr" (decision 175): symbol on its circle like text (4.5:1), circle against the card (3:1, WCAG 1.4.11). */
export function lowNavTones(t: BrandColors): string[] {
  return Object.entries(navToneTokens).flatMap(([tone, { bg, fg }]) => {
    const out: string[] = [];
    const symbol = contrast(t[fg], t[bg]);
    const circle = contrast(t[bg], t.surface);
    if (symbol < 4.5) out.push(`${tone}: symbol ${symbol.toFixed(2)}`);
    if (circle < 3) out.push(`${tone}: circle on card ${circle.toFixed(2)}`);
    return out;
  });
}
