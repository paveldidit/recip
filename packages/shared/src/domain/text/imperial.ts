import { fahrenheitToCelsius } from '../ingredients/units';

const DEG = String.raw`(?:\s*[°º˚]\s*|\s+degrees?\s+|\s+deg\.?\s+|\s*)`;
const F_UNIT = String.raw`(?:Fahrenheit\b|F\b)`;
const C_UNIT = String.raw`(?:Celsius\b|C\b)`;
const FRAC: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

function parseInchNumber(s: string): number {
  const mixed = /^(\d+)?\s*([½¼¾⅓⅔])$/.exec(s);
  if (mixed) return Number(mixed[1] ?? 0) + FRAC[mixed[2]!]!;
  const frac = /^(?:(\d+)[\s-]+)?(\d+)\/(\d+)$/.exec(s);
  if (frac) return Number(frac[1] ?? 0) + Number(frac[2]) / Number(frac[3]);
  return Number(s.replace(',', '.'));
}

function cm(inches: number, lang: 'de' | 'en'): string {
  const v = inches * 2.54;
  const r = v < 5 ? Math.round(v * 2) / 2 : Math.round(v);
  const s = String(r);
  return lang === 'de' ? s.replace('.', ',') : s;
}

/**
 * Converts imperial values inside free text (steps) to metric:
 * "400°F" / "350 degrees F" → "205 °C" (rounded to 5); "400°F (200°C)" keeps only "200 °C";
 * "9-inch pan" → "23-cm pan", "9 x 13 inch" → "23 x 33 cm", "2 inches" → "5 cm".
 * Text that is already metric is left untouched.
 */
export function convertImperialInText(text: string, opts: { language?: 'de' | 'en' } = {}): string {
  const lang = opts.language ?? 'de';
  let out = text;

  // 200°C (400°F) → 200 °C
  out = out.replace(new RegExp(String.raw`(\d{2,3})\s*[°º˚]?\s*${C_UNIT}\s*[(/\[]\s*\d{2,3}${DEG}${F_UNIT}\s*[)\]]?`, 'g'), '$1 °C');
  // 400°F (200°C) / 400°F/200°C / 400°F or 200°C → 200 °C
  out = out.replace(
    new RegExp(String.raw`\d{2,3}${DEG}${F_UNIT}\s*(?:[(/\[]|,?\s*or\s+|,?\s*oder\s+)\s*(\d{2,3})\s*[°º˚]?\s*${C_UNIT}\s*[)\]]?`, 'g'),
    '$1 °C',
  );
  // ranges: 350-375°F
  out = out.replace(new RegExp(String.raw`(\d{3})\s*(?:-|–|to|bis)\s*(\d{3})${DEG}${F_UNIT}`, 'g'), (_, a: string, b: string) =>
    `${fahrenheitToCelsius(Number(a))}–${fahrenheitToCelsius(Number(b))} °C`,
  );
  // single values
  out = out.replace(new RegExp(String.raw`(\d{2,3})${DEG}${F_UNIT}`, 'g'), (_, f: string) => `${fahrenheitToCelsius(Number(f))} °C`);

  // dimensions: 9 x 13 inch / 9x13-inch
  const INCH = String.raw`(?:-?\s?inch(?:es)?\b|-?["″”]|\s?in\.(?=\s|$))`;
  const N = String.raw`(\d+\s+\d+/\d+|\d+/\d+|\d*[½¼¾⅓⅔]|\d+(?:[.,]\d+)?)`;
  out = out.replace(new RegExp(String.raw`${N}\s*[x×]\s*${N}${INCH}`, 'gi'), (_, a: string, b: string) => `${cm(parseInchNumber(a), lang)} x ${cm(parseInchNumber(b), lang)} cm`);
  out = out.replace(new RegExp(String.raw`(?<![\w/])${N}(-?)\s?(?:inch(?:es)?\b|["″”](?=[\s,.;)-]|$))`, 'gi'), (m: string, n: string) => {
    const hyphen = m.charAt(n.length) === '-';
    return `${cm(parseInchNumber(n), lang)}${hyphen ? '-cm' : ' cm'}`;
  });
  return out;
}
