import { foldText } from '../ingredients/normalize';

const TRACKING = /^(utm_|fbclid|gclid|mc_|ref$|ref_|igshid|si$)/i;

/** Normalises a URL for duplicate detection (lower-case host, no www, no tracking params, no hash, no trailing slash). */
export function normalizeUrl(input: string): string {
  try {
    const u = new URL(input.trim());
    u.hash = '';
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    u.protocol = 'https:';
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    let s = u.toString();
    if (s.endsWith('/')) s = s.slice(0, -1);
    return s;
  } catch {
    return input.trim().toLowerCase();
  }
}

/** Extracts http(s) links from arbitrary text (one per line or mixed with other text). */
export function extractUrls(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"'()]+/gi) ?? [];
  const cleaned = found.map((u) => u.replace(/[.,;:!?]+$/, ''));
  const seen = new Set<string>();
  return cleaned.filter((u) => {
    const n = normalizeUrl(u);
    if (seen.has(n)) return false;
    seen.add(n);
    return true;
  });
}

/**
 * The first link in pasted text, as https URL: "Schau mal https://…", "www.example.org/x"
 * inside a sentence, or a bare "example.org/rezept". Undefined when there is none.
 */
export function findUrl(text: string): string | undefined {
  const t = text.trim();
  const http = extractUrls(t)[0];
  if (http) return http;
  const www = t.match(/(?:^|[\s(<"'])(www\.[\w-]+(?:\.[\w-]+)+(?:\/[^\s<>"'()]*)?)/i)?.[1];
  if (www) return `https://${www.replace(/[.,;:!?]+$/, '')}`;
  if (/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(t)) return `https://${t}`;
  return undefined;
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = ` ${foldText(s)} `;
  for (let i = 0; i < t.length - 1; i++) {
    const g = t.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

/** Dice coefficient on character bigrams, 0..1. */
export function titleSimilarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  let inter = 0;
  let total = 0;
  for (const [g, n] of A) {
    inter += Math.min(n, B.get(g) ?? 0);
    total += n;
  }
  for (const n of B.values()) total += n;
  return total ? (2 * inter) / total : 0;
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  sourceUrl?: string;
}

/** Finds an existing recipe with the same normalised URL or a very similar title (≥ 0.9). */
export function findDuplicate<T extends DuplicateCandidate>(
  candidate: { title?: string; sourceUrl?: string },
  existing: T[],
  threshold = 0.9,
): { match: T; reason: 'url' | 'title' } | undefined {
  if (candidate.sourceUrl) {
    const n = normalizeUrl(candidate.sourceUrl);
    const m = existing.find((e) => e.sourceUrl && normalizeUrl(e.sourceUrl) === n);
    if (m) return { match: m, reason: 'url' };
  }
  if (candidate.title) {
    const m = existing.find((e) => titleSimilarity(e.title, candidate.title!) >= threshold);
    if (m) return { match: m, reason: 'title' };
  }
  return undefined;
}
