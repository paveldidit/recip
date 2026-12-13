import { describe, expect, it } from 'vitest';
import { brand, brandCss, colorSchemes, DEFAULT_COLOR_SCHEME, navToneTokens, themeBarColor, themeBootScript, type BrandColors } from '../config/brand';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** [foreground, background, minimum ratio] as the app combines them. */
const pairs: [keyof BrandColors | 'white', keyof BrandColors, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'accentSoft', 4.5],
  ['textMuted', 'bg', 4.5],
  ['textMuted', 'surface', 4.5],
  ['accentStrong', 'bg', 4.5],
  ['accentStrong', 'surface', 4.5],
  ['accentStrong', 'accentSoft', 4.5],
  ['onAccent', 'accent', 4.5],
  ['accent', 'bg', 3],
  ['onHighlight', 'highlight', 4.5],
  ['danger', 'bg', 4.5],
  ['danger', 'dangerSoft', 4.5],
  ['warning', 'warningSoft', 4.5],
  ['white', 'nav', 4.5],
  ['navInactive', 'nav', 4.5],
  ['bg', 'danger', 4.5],
];

describe('colour schemes', () => {
  it('has 6 schemes (2 natural, 2 plain, 2 bold) with the same tokens in light and dark', () => {
    expect(colorSchemes.map((c) => c.group)).toEqual(['natural', 'natural', 'plain', 'plain', 'bold', 'bold']);
    const keys = Object.keys(colorSchemes[0].light).sort();
    for (const c of colorSchemes) {
      expect(Object.keys(c.light).sort()).toEqual(keys);
      expect(Object.keys(c.dark).sort()).toEqual(keys);
    }
  });

  for (const c of colorSchemes) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${c.id} (${mode}) is readable`, () => {
        const t = c[mode];
        const low = pairs
          .map(([f, b, min]) => ({ f, b, min, v: contrast(f === 'white' ? '#FFFFFF' : t[f], t[b]) }))
          .filter((p) => p.v < p.min)
          .map((p) => `${p.f} on ${p.b}: ${p.v.toFixed(2)}`);
        expect(low).toEqual([]);
      });
    }
  }

  // "Mehr" (decision 175): symbol on its circle like text (4.5:1), circle against the card (3:1, WCAG 1.4.11)
  for (const c of colorSchemes) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${c.id} (${mode}) has readable symbols on "Mehr"`, () => {
        const t = c[mode];
        const low = Object.entries(navToneTokens).flatMap(([tone, { bg, fg }]) => {
          const out: string[] = [];
          const symbol = contrast(t[fg], t[bg]);
          const circle = contrast(t[bg], t.surface);
          if (symbol < 4.5) out.push(`${tone}: symbol ${symbol.toFixed(2)}`);
          if (circle < 3) out.push(`${tone}: circle on card ${circle.toFixed(2)}`);
          return out;
        });
        expect(low).toEqual([]);
      });
    }
  }

  it('renders CSS for every scheme in light, dark and "system"', () => {
    const css = brandCss();
    for (const c of colorSchemes) {
      expect(css).toContain(`:root[data-color-theme="${c.id}"]{--recip-bg:${c.light.bg};`);
      expect(css).toContain(`:root[data-color-theme="${c.id}"][data-theme="dark"]{--recip-bg:${c.dark.bg};`);
      expect(css).toContain(`:root[data-color-theme="${c.id}"][data-theme="system"]`);
    }
  });

  it('boot script applies the saved scheme and status bar colour before the first paint', () => {
    const run = (stored: Record<string, string>, dark = false) => {
      const attrs: Record<string, string> = {};
      const meta = { content: '', setAttribute: (_: string, v: string) => (meta.content = v) };
      const media = () => ({ matches: dark });
      // the script only touches these globals; run it with fakes
      new Function('localStorage', 'document', 'window', 'matchMedia', themeBootScript())(
        { getItem: (k: string) => stored[k] ?? null },
        { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) }, querySelector: () => meta },
        { matchMedia: media },
        media,
      );
      return { attrs, color: meta.content };
    };
    expect(run({})).toEqual({ attrs: { 'data-theme': 'light', 'data-color-theme': DEFAULT_COLOR_SCHEME }, color: themeBarColor('light') });
    expect(run({ 'recip.theme': 'system', 'recip.colorScheme': 'cobalt' }, true)).toEqual({
      attrs: { 'data-theme': 'system', 'data-color-theme': 'cobalt' },
      color: themeBarColor('dark', 'cobalt'),
    });
    expect(run({ 'recip.colorScheme': 'unknown' }).attrs['data-color-theme']).toBe(DEFAULT_COLOR_SCHEME);
  });
});

describe('manifest colours', () => {
  it('use the app background of the default scheme, so the Android navigation bar does not stand out', () => {
    expect(brand.defaultTheme).toBe('light');
    expect(brand.themeColor).toBe(themeBarColor('light', DEFAULT_COLOR_SCHEME));
    expect(brand.backgroundColor).toBe(brand.themeColor);
  });
});
