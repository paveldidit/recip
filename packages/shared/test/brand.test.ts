import { describe, expect, it } from 'vitest';
import {
  brand,
  brandCss,
  colorSchemes,
  DEFAULT_COLOR_SCHEME,
  MANIFEST_FILE,
  manifestFileFor,
  manifestFileName,
  manifestVariants,
  navToneTokens,
  themeBarColor,
  themeBootScript,
  webManifest,
  type BrandColors,
} from '../config/brand';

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

describe('colour schemes', () => {
  it('has 10 schemes (3 natural, 3 plain, 4 bold) with the same tokens in light and dark', () => {
    expect(colorSchemes.map((c) => c.group)).toEqual(['natural', 'natural', 'natural', 'plain', 'plain', 'plain', 'bold', 'bold', 'bold', 'bold']);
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

describe('manifest per colour scheme and mode (decision 235)', () => {
  const base = '/recip/';

  it('builds 20 variants that differ from the standard manifest only in their colours', () => {
    const variants = manifestVariants(base);
    expect(variants).toHaveLength(colorSchemes.length * 2);
    expect(variants).toHaveLength(20);
    const { theme_color: _t, background_color: _b, ...standard } = webManifest(base);
    for (const v of variants) {
      const scheme = colorSchemes.find((c) => c.id === v.scheme)!;
      expect(v.manifest.theme_color).toBe(scheme[v.mode].bg);
      expect(v.manifest.background_color).toBe(scheme[v.mode].bg);
      expect(v.manifest.id).toBe(base);
      const { theme_color: _vt, background_color: _vb, ...rest } = v.manifest;
      expect(rest).toEqual(standard);
    }
    expect(new Set(variants.map((v) => v.fileName)).size).toBe(20);
  });

  it('the standard manifest keeps the default scheme in light', () => {
    expect(webManifest(base).theme_color).toBe(brand.themeColor);
    expect(brand.themeColor).toBe(themeBarColor('light', DEFAULT_COLOR_SCHEME));
  });

  it('names the file after scheme and mode', () => {
    expect(manifestFileName('raspberry', 'dark')).toBe('manifest-raspberry-dark.webmanifest');
    expect(manifestFileFor('raspberry', 'dark')).toBe('manifest-raspberry-dark.webmanifest');
    expect(manifestFileFor('dove', 'light')).toBe('manifest-dove-light.webmanifest');
    expect(manifestFileFor(null, 'dark')).toBe(`manifest-${DEFAULT_COLOR_SCHEME}-dark.webmanifest`);
    expect(manifestFileFor('purple', 'dark')).toBe(MANIFEST_FILE);
  });

  /** Runs the inline boot script against a stubbed page and returns the manifest href it sets. */
  function boot(stored: Record<string, string>, phoneDark: boolean, href: string | null = '/recip/manifest.webmanifest'): string | null {
    const attrs: Record<string, string> = {};
    let linkHref = href;
    const link = { getAttribute: () => linkHref, setAttribute: (_: string, v: string) => (linkHref = v) };
    const document = {
      documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
      querySelector: (sel: string) => (sel.startsWith('link') ? (href === null ? null : link) : null),
    };
    const localStorage = { getItem: (k: string) => stored[k] ?? null };
    const matchMedia = () => ({ matches: phoneDark });
    new Function('document', 'localStorage', 'window', 'matchMedia', themeBootScript())(document, localStorage, { matchMedia }, matchMedia);
    return linkHref;
  }

  it('boot script points the manifest link at the variant of the stored choice', () => {
    expect(boot({ 'recip.theme': 'dark', 'recip.colorScheme': 'raspberry' }, false)).toBe('/recip/manifest-raspberry-dark.webmanifest');
    expect(boot({ 'recip.theme': 'light', 'recip.colorScheme': 'dove' }, true)).toBe('/recip/manifest-dove-light.webmanifest');
    // "Wie das Handy": the phone setting at start counts
    expect(boot({ 'recip.theme': 'system', 'recip.colorScheme': 'cobalt' }, true)).toBe('/recip/manifest-cobalt-dark.webmanifest');
    expect(boot({ 'recip.theme': 'system', 'recip.colorScheme': 'cobalt' }, false)).toBe('/recip/manifest-cobalt-light.webmanifest');
    // nothing stored: default theme and scheme
    expect(boot({}, true)).toBe(`/recip/${manifestFileFor(null, brand.defaultTheme)}`);
    // unknown value: standard manifest
    expect(boot({ 'recip.theme': 'dark', 'recip.colorScheme': 'purple' }, false)).toBe('/recip/manifest.webmanifest');
    // no link (dev server): nothing happens, no error
    expect(boot({ 'recip.colorScheme': 'raspberry' }, false, null)).toBeNull();
  });

  it('boot script and manifestFileFor agree for every scheme and mode', () => {
    for (const c of colorSchemes) {
      for (const mode of ['light', 'dark'] as const) {
        expect(boot({ 'recip.theme': mode, 'recip.colorScheme': c.id }, false, '/manifest.webmanifest')).toBe(`/${manifestFileFor(c.id, mode)}`);
      }
    }
  });
});
