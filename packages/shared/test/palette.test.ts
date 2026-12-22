import { describe, expect, it } from 'vitest';
import { colorSchemes, manifestVariants } from '../config/brand';
import {
  buildCachedPalette,
  colorDistance,
  derivePalette,
  hexToOklch,
  isBrightMain,
  mainColorNotes,
  MAX_PALETTE_NAME,
  nearestManifestFile,
  oklchToHex,
  paletteSwatches,
  parseColorCode,
  parsePaletteValue,
  suggestPaletteColors,
  swatchHues,
  usesMainAsSurface,
  type PaletteColors,
} from '../src';
import { lowContrast, lowNavTones } from './scheme-contrast';

function problems(p: PaletteColors): string[] {
  const s = derivePalette(p);
  const bad = (['light', 'dark'] as const).flatMap((m) => [...lowContrast(s[m]), ...lowNavTones(s[m])].map((x) => `${m} ${x}`));
  const colors = [...Object.values(s.light), ...Object.values(s.dark), ...s.placeholders.light, ...s.placeholders.dark];
  if (colors.some((c) => !/^#[0-9A-F]{6}$/.test(c))) bad.push('not a colour');
  return bad.map((x) => `${JSON.stringify(p)}: ${x}`);
}
const both = (p: PaletteColors) => [...problems(p), ...problems({ ...p, lightMode: 'surface' })];

/** Fixed sequence of colours, the same in every run. */
function randomColors(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return `#${Math.floor((x / 2147483648) * 0x1000000).toString(16).padStart(6, '0')}`.toUpperCase();
  };
}

describe('derived palettes are readable (decision 271)', () => {
  it('main colours on a grid, with suggestions', () => {
    const bad: string[] = [];
    for (let h = 0; h < 360; h += 15) for (const l of [0.1, 0.3, 0.45, 0.6, 0.73, 0.85, 0.97]) for (const c of [0, 0.06, 0.15, 0.3]) bad.push(...both({ main: oklchToHex(l, c, h) }));
    expect(bad).toEqual([]);
  });

  it('extreme colours in every role', () => {
    const extreme = ['#FFFFFF', '#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF', '#808080'];
    const bad: string[] = [];
    for (const main of extreme) for (const other of extreme) bad.push(...both({ main, second: other, base: other, nav: other }));
    expect(bad).toEqual([]);
  });

  it('3000 random palettes', () => {
    const next = randomColors(48);
    const bad: string[] = [];
    for (let i = 0; i < 3000; i++) bad.push(...both({ main: next(), second: next(), base: next(), nav: next() }));
    expect(bad).toEqual([]);
  });

  it('all offered colour fields', () => {
    const colors = paletteSwatches.flatMap((r) => r.colors);
    expect(colors).toHaveLength(24);
    for (const r of paletteSwatches) expect(r.colors).toHaveLength(swatchHues.length);
    expect(colors.flatMap((main) => both({ main }))).toEqual([]);
  });
});

describe('values agreed with the prototype', () => {
  it.each([
    ['#FFE500', '#7A6D00', '#F7E040'],
    ['#CFEFFF', '#526F7D', '#C4E4F4'],
    ['#39FF14', '#137D00', '#91F084'],
    ['#FFFFFF', '#6C6C6C', '#DEDEDE'],
    ['#000000', '#000000', '#AEAEAE'],
    ['#E0201B', '#D70E0F', '#FF8576'],
  ])('buttons for %s', (main, light, dark) => {
    const s = derivePalette({ main });
    expect([s.light.accent, s.dark.accent]).toEqual([light, dark]);
  });

  it('suggestions for the other colours', () => {
    expect(suggestPaletteColors('#0E7C86')).toEqual({ second: '#FFBAD4', base: '#96C8CE', nav: '#0B2E32' });
    // a missing colour is the suggestion
    expect(derivePalette({ main: '#0E7C86' })).toEqual(derivePalette({ main: '#0E7C86', ...suggestPaletteColors('#0E7C86') }));
  });
});

describe('main colour that is too bright (decision 272)', () => {
  it('is recognised; the choice only counts there', () => {
    expect(['#FFE500', '#39FF14', '#70D9CC'].filter((c) => !isBrightMain(c))).toEqual([]);
    // nearly white counts as grey, not as a colour that could fill areas
    expect(['#CFEFFF', '#FFFFFF', '#0E7C86', '#000000'].filter(isBrightMain)).toEqual([]);
    expect(usesMainAsSurface({ main: '#FFE500', lightMode: 'surface' })).toBe(true);
    expect(derivePalette({ main: '#0E7C86', lightMode: 'surface' })).toEqual(derivePalette({ main: '#0E7C86' }));
  });

  it('"surface" gives dark buttons and coloured areas in light, dark mode stays the same', () => {
    const darken = derivePalette({ main: '#FFE500' });
    const surface = derivePalette({ main: '#FFE500', lightMode: 'surface' });
    expect(hexToOklch(surface.light.accent).l).toBeLessThan(0.4);
    expect(hexToOklch(surface.light.accentSoft).c).toBeGreaterThan(hexToOklch(darken.light.accentSoft).c * 1.5);
    expect(surface.dark).toEqual(darken.dark);
  });

  it('notes what happens to the main colour', () => {
    const notes = (main: string) => mainColorNotes({ main }, derivePalette({ main }));
    expect(notes('#FFE500')).toMatchObject({ bright: true, changedInLight: true });
    expect(notes('#0E7C86')).toEqual({ bright: false, changedInLight: false, changedInDark: true, likeDanger: false });
    expect(notes('#A8463A').likeDanger).toBe(true);
  });
});

describe('colour input', () => {
  it('reads colour codes with and without #, three and six digits', () => {
    expect(['#0E7C86', '0e7c86', ' #fff ', 'abc'].map(parseColorCode)).toEqual(['#0E7C86', '#0E7C86', '#FFFFFF', '#AABBCC']);
    expect(['', '#', '#12', '#1234', '#12345', '#1234567', 'blau', '#GGGGGG', '##FFF', 'rgb(0,0,0)'].map(parseColorCode)).toEqual(Array(10).fill(undefined));
  });

  it('colours survive the way through OKLCH', () => {
    const next = randomColors(7);
    for (let i = 0; i < 500; i++) {
      const hex = next();
      const { l, c, h } = hexToOklch(hex);
      expect(colorDistance(oklchToHex(l, c, h), hex), hex).toBeLessThan(0.005);
    }
  });
});

describe('stored values (may come from the other phone)', () => {
  it('drops a palette without a valid main colour', () => {
    for (const v of [null, 'x', [], {}, { name: 'A' }, { main: 'red' }, { main: '#FFF' }, { main: '#0E7C86;}' }, { main: 5 }]) expect(parsePaletteValue(v)).toBeUndefined();
  });

  it('turns invalid other colours into the suggestion and cleans the rest', () => {
    expect(parsePaletteValue({ name: `  ${'x'.repeat(40)}`, main: '#0e7c86', second: 'url(x)', base: '#112233', nav: null, lightMode: 'new', order: 'a', extra: 1 })).toEqual({
      name: 'x'.repeat(MAX_PALETTE_NAME),
      main: '#0E7C86',
      base: '#112233',
      order: 0,
    });
    expect(parsePaletteValue({ name: 7, main: '#0E7C86', lightMode: 'surface', order: 3 })).toEqual({ name: '', main: '#0E7C86', lightMode: 'surface', order: 3 });
  });
});

describe('copy for the start (decision 273)', () => {
  const files = new Set(manifestVariants('/').map((v) => v.fileName));

  it('contains the derived colours for light, dark and "follow the phone", never the name', () => {
    const p = { name: '}</style><b>', main: '#0E7C86' };
    const s = derivePalette(p);
    const c = buildCachedPalette('id1', p);
    expect(c.css).toContain(`:root[data-color-theme="custom"]{--recip-bg:${s.light.bg};`);
    expect(c.css).toContain(`:root[data-color-theme="custom"][data-theme="dark"]{--recip-bg:${s.dark.bg};`);
    expect(c.css).toContain(':root[data-color-theme="custom"][data-theme="system"]');
    expect(c.css).not.toContain('<');
    expect(c).toMatchObject({ id: 'id1', name: p.name, bars: [s.light.bg, s.dark.bg], manifests: ['manifest-fjord-light.webmanifest', 'manifest-fjord-dark.webmanifest'] });
  });

  it('uses existing manifests; a fixed background finds its own scheme', () => {
    const next = randomColors(99);
    for (let i = 0; i < 200; i++) for (const m of buildCachedPalette('x', { name: '', main: next(), base: next() }).manifests) expect(files.has(m), m).toBe(true);
    // a fixed background finds a file with exactly that colour (two schemes share one)
    const colorOf = new Map(manifestVariants('/').map((v) => [v.fileName, v.manifest.theme_color]));
    for (const s of colorSchemes) for (const m of ['light', 'dark'] as const) expect(colorOf.get(nearestManifestFile(s[m].bg, m))).toBe(s[m].bg);
  });
});
