/**
 * Colour maths for custom palettes (decision 271). OKLCH = lightness 0–1, chroma (strength) 0–~0.32, hue in degrees.
 * Equal steps in OKLCH look equally large, so the lightness steps of the fixed schemes work for every hue.
 */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && HEX.test(v);
}

export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const RAD = Math.PI / 180;

function linearRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [toLinear((n >> 16) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

function oklchToLinearRgb(l: number, c: number, h: number): [number, number, number] {
  const a = c * Math.cos(h * RAD);
  const b = c * Math.sin(h * RAD);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

/** `#RRGGBB` for an OKLCH colour. A strength the screen cannot show at this lightness is reduced; hue and lightness stay. */
export function oklchToHex(l: number, c: number, h: number): string {
  const fits = (x: number) => oklchToLinearRgb(l, x, h).every((v) => v >= -1e-4 && v <= 1.0001);
  let chroma = c;
  if (!fits(c)) {
    let low = 0;
    let high = c;
    for (let i = 0; i < 12; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    chroma = low;
  }
  const channels = oklchToLinearRgb(l, chroma, h).map((v) => Math.round(255 * toGamma(clamp(v, 0, 1))));
  return `#${channels.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function hexToOklab(hex: string): [number, number, number] {
  const [r, g, b] = linearRgb(hex);
  const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

export function hexToOklch(hex: string): Oklch {
  const [l, a, b] = hexToOklab(hex);
  return { l, c: Math.hypot(a, b), h: (Math.atan2(b, a) / RAD + 360) % 360 };
}

/** How different two colours look (distance in OKLab); below about 0.02 hardly visible. */
export function colorDistance(a: string, b: string): number {
  const x = hexToOklab(a);
  const y = hexToOklab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

function luminance(hex: string): number {
  const [r, g, b] = linearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** A colour code typed by a person: with or without `#`, three or six digits. `undefined` = not a colour code. */
export function parseColorCode(text: string): string | undefined {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim())?.[1];
  if (!digits) return undefined;
  const six = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
  return `#${six.toUpperCase()}`;
}
