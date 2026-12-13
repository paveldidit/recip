import { foldText } from '../ingredients/normalize';

const TRACKING = /^(utm_|fbclid|gclid|mc_|ref$|ref_|igshid|si$|_branch_)/i;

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

/**
 * Removes characters that are invisible on screen but split words for {@link foldText}:
 * soft hyphen, zero-width space/joiners, word joiner, BOM. No-break spaces become plain spaces.
 */
export function stripInvisible(s: string): string {
  return s.replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '').replace(/[\u00a0\u202f\u2007]/g, ' ');
}

/** KptnCook recipe id from a page URL (`/de/recipes/<slug>/<uid>`, `/recipe/<name>/<uid>`, `?recipe_uid=`). */
function kptnCookRecipeId(u: URL): string | undefined {
  if (!/(^|\.)kptncook\.com$/i.test(u.hostname)) return undefined;
  const param = u.searchParams.get('recipe_uid');
  if (param) return param.toLowerCase();
  const m = u.pathname.match(/\/recipes?\/[^/]+\/([^/?#]+)\/?$/i);
  return m?.[1]?.toLowerCase();
}

/**
 * The key two links of the same recipe share. For KptnCook the recipe id of the loaded page, so
 * different share links (each share makes a new short link) and languages still match; for
 * every other site the normalised URL (decision 196).
 */
export function sourceKey(url: string): string {
  try {
    const id = kptnCookRecipeId(new URL(url.trim()));
    if (id) return `kptncook:${id}`;
  } catch {
    // not a URL: compare as text
  }
  return normalizeUrl(url);
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = ` ${foldText(stripInvisible(s))} `;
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

/** Finds an existing recipe with the same source (see {@link sourceKey}) or a very similar title (≥ 0.9). */
export function findDuplicate<T extends DuplicateCandidate>(
  candidate: { title?: string; sourceUrl?: string },
  existing: T[],
  threshold = 0.9,
): { match: T; reason: 'url' | 'title' } | undefined {
  if (candidate.sourceUrl) {
    const n = sourceKey(candidate.sourceUrl);
    const m = existing.find((e) => e.sourceUrl && sourceKey(e.sourceUrl) === n);
    if (m) return { match: m, reason: 'url' };
  }
  if (candidate.title) {
    const m = existing.find((e) => titleSimilarity(e.title, candidate.title!) >= threshold);
    if (m) return { match: m, reason: 'title' };
  }
  return undefined;
}

/** Review hint of a recipe whose source showed only part of the steps (KptnCook share pages, decision 136). */
export const PARTIAL_STEPS_ISSUE = 'steps-incomplete';

/**
 * A recipe that is not finished yet: still waiting in the inbox ("Neu importiert") or marked
 * "Schritte unvollständig". A new import replaces it without asking (decision 196).
 */
export function isUnfinishedImport(r: { inbox?: boolean; issues?: readonly string[] }): boolean {
  return !!r.inbox || !!r.issues?.includes(PARTIAL_STEPS_ISSUE);
}

export interface ImportMatch<T> {
  match: T;
  reason: 'url' | 'title';
  /** true: only an unfinished import exists ({@link isUnfinishedImport}) → replace it, no warning. */
  draft: boolean;
}

/**
 * The recipe a new import would duplicate (decision 196). A finished recipe wins over an unfinished
 * one (the warning must not be skipped because an old draft of the same recipe also exists); within
 * each group a source match wins over a title match.
 */
export function findImportMatch<T extends DuplicateCandidate & { inbox?: boolean; issues?: readonly string[] }>(
  candidate: { title?: string; sourceUrl?: string },
  existing: readonly T[],
  threshold = 0.9,
): ImportMatch<T> | undefined {
  const key = candidate.sourceUrl ? sourceKey(candidate.sourceUrl) : undefined;
  const title = candidate.title?.trim();
  const hits: { match: T; reason: 'url' | 'title' }[] = [];
  for (const e of existing) {
    if (key && e.sourceUrl && sourceKey(e.sourceUrl) === key) hits.push({ match: e, reason: 'url' });
    else if (title && titleSimilarity(e.title, title) >= threshold) hits.push({ match: e, reason: 'title' });
  }
  const rank = (h: { match: T; reason: 'url' | 'title' }) => (isUnfinishedImport(h.match) ? 2 : 0) + (h.reason === 'url' ? 0 : 1);
  const best = hits.sort((a, b) => rank(a) - rank(b))[0];
  return best ? { ...best, draft: isUnfinishedImport(best.match) } : undefined;
}
