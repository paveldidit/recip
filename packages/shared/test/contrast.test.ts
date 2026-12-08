import { describe, expect, it } from 'vitest';
import { brand } from '../config/brand';

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe('design tokens contrast (WCAG AA 4.5:1 for text)', () => {
  for (const mode of ['light', 'dark'] as const) {
    const c = brand[mode];
    const pairs: [string, string, string][] = [
      ['text/bg', c.text, c.bg],
      ['text/surface', c.text, c.surface],
      ['muted/bg', c.textMuted, c.bg],
      ['muted/surface', c.textMuted, c.surface],
      ['onAccent/accent', c.onAccent, c.accent],
      ['accentStrong/accentSoft', c.accentStrong, c.accentSoft],
      ['onHighlight/highlight', c.onHighlight, c.highlight],
      ['danger/dangerSoft', c.danger, c.dangerSoft],
      ['warning/warningSoft', c.warning, c.warningSoft],
    ];
    for (const [name, fg, bg] of pairs) {
      it(`${mode}: ${name}`, () => expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5));
    }
  }
});
