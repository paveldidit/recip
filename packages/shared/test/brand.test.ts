import { describe, expect, it } from 'vitest';
import {
  brand,
  brandCss,
  colorSchemes,
  customPaletteId,
  DEFAULT_COLOR_SCHEME,
  MANIFEST_FILE,
  manifestFileFor,
  manifestFileName,
  manifestVariants,
  parseCachedPalette,
  themeBarColor,
  themeBootScript,
  webManifest,
} from '../config/brand';
import { lowContrast, lowNavTones } from './scheme-contrast';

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
        expect(lowContrast(c[mode])).toEqual([]);
      });
    }
  }

  // "Mehr" (decision 175): symbol on its circle like text (4.5:1), circle against the card (3:1, WCAG 1.4.11)
  for (const c of colorSchemes) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${c.id} (${mode}) has readable symbols on "Mehr"`, () => {
        expect(lowNavTones(c[mode])).toEqual([]);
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

describe('custom palette before the first paint (decision 273)', () => {
  const cached = {
    id: 'p1',
    name: '</style><script>x</script>',
    css: ':root[data-color-theme="custom"]{--recip-bg:#ABCDEF;}',
    bars: ['#ABCDEF', '#123456'],
    manifests: ['manifest-dove-light.webmanifest', 'manifest-fjord-dark.webmanifest'],
  };
  const start = (scheme: string, cache: string | null, theme = 'light', phoneDark = false) => {
    const stored: Record<string, string | null> = { 'recip.theme': theme, 'recip.colorScheme': scheme, 'recip.customPalette': cache };
    const attrs: Record<string, string> = {};
    const styles: { id?: string; textContent?: string }[] = [];
    const meta = { content: '', setAttribute: (_: string, v: string) => (meta.content = v) };
    const link = { href: '/recip/manifest.webmanifest', getAttribute: () => link.href, setAttribute: (_: string, v: string) => (link.href = v) };
    const document = {
      documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
      querySelector: (sel: string) => (sel.startsWith('link') ? link : meta),
      createElement: () => ({}),
      head: { appendChild: (el: { id?: string; textContent?: string }) => styles.push(el) },
    };
    const matchMedia = () => ({ matches: phoneDark });
    new Function('document', 'localStorage', 'window', 'matchMedia', themeBootScript())(document, { getItem: (k: string) => stored[k] ?? null }, { matchMedia }, matchMedia);
    return { theme: attrs['data-color-theme'], bar: meta.content, manifest: link.href.replace('/recip/', ''), styles };
  };

  it('applies the stored copy: style, bar colour and manifest in the right mode', () => {
    const raw = JSON.stringify(cached);
    const styles = [{ id: 'custom-palette', textContent: cached.css }];
    expect(start('custom:p1', raw)).toEqual({ theme: 'custom', bar: '#ABCDEF', manifest: cached.manifests[0], styles });
    expect(start('custom:p1', raw, 'dark')).toEqual({ theme: 'custom', bar: '#123456', manifest: cached.manifests[1], styles });
    expect(start('custom:p1', raw, 'system', true)).toEqual({ theme: 'custom', bar: '#123456', manifest: cached.manifests[1], styles });
  });

  it.each([
    ['missing', null],
    ['of another palette', JSON.stringify({ ...cached, id: 'p2' })],
    ['not JSON', '{"id":"p1"'],
    ['null', 'null'],
    ['incomplete', JSON.stringify({ id: 'p1', css: 'x' })],
  ])('starts in the default scheme when the copy is %s', (_, raw) => {
    const s = start('custom:p1', raw, 'dark');
    expect(s).toEqual({ theme: DEFAULT_COLOR_SCHEME, bar: themeBarColor('dark'), manifest: manifestFileFor(null, 'dark'), styles: [] });
    // the app decides the same way
    const parsed = parseCachedPalette(raw, 'p1');
    expect(parsed).toBeUndefined();
    expect(manifestFileFor('custom:p1', 'dark', parsed)).toBe(s.manifest);
    expect(themeBarColor('dark', 'custom:p1', parsed)).toBe(s.bar);
  });

  it('a stored copy does not touch fixed schemes', () => {
    expect(start('cobalt', JSON.stringify(cached))).toEqual({ theme: 'cobalt', bar: themeBarColor('light', 'cobalt'), manifest: manifestFileFor('cobalt', 'light'), styles: [] });
  });

  it('the app uses bar colour and manifest of the copy', () => {
    const p = parseCachedPalette(JSON.stringify(cached), 'p1');
    expect(p).toEqual(cached);
    expect(themeBarColor('dark', 'custom:p1', p)).toBe('#123456');
    expect(manifestFileFor('custom:p1', 'light', p)).toBe(cached.manifests[0]);
    expect(customPaletteId('custom:p1')).toBe('p1');
    expect(customPaletteId('custom:')).toBeUndefined();
    expect(customPaletteId('forest')).toBeUndefined();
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
