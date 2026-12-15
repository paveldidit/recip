/**
 * Text helpers for recipe data from web pages and pasted text (entities, tags, ISO durations, yields).
 * Pure, no DOM: used by the worker extractors and by the on-device JSON import (decision 223).
 */

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è',
  agrave: 'à', aacute: 'á', ccedil: 'ç', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', times: '×',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', bull: '•', middot: '·',
  ecirc: 'ê', ocirc: 'ô', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', euro: '€', shy: '',
};

function decodeOnce(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      } catch {
        return m;
      }
    }
    return NAMED[e] ?? NAMED[e.toLowerCase()] ?? m;
  });
}

/** Decodes HTML entities (twice, because sites sometimes double-encode). */
export function decodeEntities(s: string): string {
  const once = decodeOnce(s);
  return once.includes('&') ? decodeOnce(once) : once;
}

/** Strips tags (block-level ones become spaces/newlines), decodes entities, normalises whitespace. */
export function cleanText(input: unknown): string {
  if (typeof input !== 'string') return '';
  const noTags = input
    .replace(/<\s*br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, ' ')
    .replace(/<[^>]*>/g, '');
  return decodeEntities(noTags)
    .replace(/[\p{Zs}\u200b]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Like cleanText but keeps line breaks as separators and returns the non-empty lines. */
export function cleanLines(input: unknown): string[] {
  if (typeof input !== 'string') return [];
  const withBreaks = input.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n');
  return withBreaks
    .split(/\r?\n/)
    .map((l) => cleanText(l))
    .filter(Boolean);
}

/** ISO-8601 duration (PT1H30M, P0DT45M, P1DT2H) → minutes. */
export function parseDuration(input: unknown): number | undefined {
  if (typeof input !== 'string') return undefined;
  const m = /^P(?:(\d+(?:[.,]\d+)?)W)?(?:(\d+(?:[.,]\d+)?)D)?(?:T(?:(\d+(?:[.,]\d+)?)H)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)S)?)?$/i.exec(
    input.trim(),
  );
  if (!m) return undefined;
  const n = (v: string | undefined) => (v ? parseFloat(v.replace(',', '.')) : 0);
  const minutes = n(m[1]) * 7 * 1440 + n(m[2]) * 1440 + n(m[3]) * 60 + n(m[4]) + n(m[5]) / 60;
  return minutes > 0 ? Math.round(minutes) : undefined;
}

/** "4 Portionen", 4, ["4", "4 servings"] → { servings: 4, servingsText: "4 servings" } */
export function parseYield(input: unknown): { servings?: number; servingsText?: string } {
  const items = (Array.isArray(input) ? input : [input])
    .map((v) => (typeof v === 'number' ? String(v) : cleanText(v)))
    .filter(Boolean);
  if (!items.length) return {};
  const numeric = items.find((s) => /\d/.test(s));
  const servings = numeric ? parseFloat(/\d+(?:[.,]\d+)?/.exec(numeric)![0].replace(',', '.')) : undefined;
  const text = items.find((s) => /[a-zäöü]/i.test(s) && /\d/.test(s)) ?? items.find((s) => /[a-zäöü]/i.test(s));
  return {
    ...(servings && servings > 0 && servings < 1000 ? { servings } : {}),
    ...(text ? { servingsText: text } : {}),
  };
}

/** Comma/semicolon separated string or array → unique cleaned list. */
export function toList(input: unknown, max = 30): string[] {
  const raw = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,;]/) : [];
  const seen = new Set<string>();
  for (const v of raw) {
    const t = cleanText(v);
    if (t) seen.add(t);
    if (seen.size >= max) break;
  }
  return [...seen];
}

/** Absolute http(s) URL, resolved against `base` when given (pasted text has none). */
export function absoluteUrl(value: unknown, base?: URL): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    const u = new URL(decodeEntities(value.trim()), base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Drops undefined/empty optional fields so JSON stays small and tidy. */
export function compact<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || (Array.isArray(v) && v.length === 0 && k !== 'ingredients' && k !== 'steps')) continue;
    out[k] = v;
  }
  return out as T;
}
