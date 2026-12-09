import { fahrenheitToCelsius, roundMetric } from '../ingredients/units';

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

const VOLUME_ML: Record<string, number> = { cup: 240, 'fl oz': 30, pint: 475, quart: 950, gallon: 3800 };
const MASS_G: Record<string, number> = { oz: 28.35, lb: 453.6 };

function unitKey(u: string): string {
  const l = u.toLowerCase().replace(/\.$/, '');
  if (/^cups?$/.test(l)) return 'cup';
  if (/^(fl\.?\s?oz|fluid ounces?)$/.test(l)) return 'fl oz';
  if (/^pints?$/.test(l)) return 'pint';
  if (/^(quarts?|qts?)$/.test(l)) return 'quart';
  if (/^gallons?$/.test(l)) return 'gallon';
  if (/^(oz|ounces?)$/.test(l)) return 'oz';
  return 'lb'; // lb, lbs, pound(s)
}

function metric(value: number, unit: string, lang: 'de' | 'en'): string {
  const fmt = (n: number) => (lang === 'de' ? String(n).replace('.', ',') : String(n));
  if (unit in VOLUME_ML) {
    const ml = roundMetric(value * VOLUME_ML[unit]!, 'volume');
    return ml >= 1000 ? `${fmt(Math.round(ml / 100) / 10)} l` : `${ml} ml`;
  }
  const g = roundMetric(value * MASS_G[unit]!, 'mass');
  return g >= 1000 ? `${fmt(Math.round(g / 100) / 10)} kg` : `${g} g`;
}

/**
 * Converts imperial values inside free text (steps) to metric:
 * "400°F" / "350 degrees F" → "205 °C" (rounded to 5); "400°F (200°C)" keeps only "200 °C";
 * "9-inch pan" → "23-cm pan", "9 x 13 inch" → "23 x 33 cm", "2 inches" → "5 cm";
 * "1/2 cup" → "120 ml", "8 oz" → "225 g", "1 lb" → "450 g", "2 quarts" → "1,9 l".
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

  // amounts: 1/2 cup, 1 ½ cups, 8 oz, 2 lbs, 1 pint; ranges "1-2 cups" convert both ends
  const UNIT = String.raw`(cups?|fl\.?\s?oz|fluid\s+ounces?|pints?|quarts?|qts?|gallons?|oz|ounces?|lbs?|pounds?)\b\.?`;
  const AMT = String.raw`(\d+\s+\d+/\d+|\d+/\d+|\d*\s?[½¼¾⅓⅔]|\d+(?:[.,]\d+)?)`;
  out = out.replace(new RegExp(String.raw`(?<![\w/.,])${AMT}(?:\s*(?:-|–|to)\s*${AMT})?\s*${UNIT}`, 'gi'), (_m, a: string, b: string | undefined, u: string) => {
    const unit = unitKey(u);
    const from = metric(parseInchNumber(a), unit, lang);
    if (!b) return from;
    const to = metric(parseInchNumber(b), unit, lang);
    return `${from.replace(/\s\S+$/, '')}–${to}`;
  });
  return out;
}
