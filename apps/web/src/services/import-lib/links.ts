import { extractUrls, normalizeUrl } from '@recip/shared';

/** True for kptncook.com and its sub domains (share.kptncook.com, mobile.kptncook.com …). */
/** Video and social platforms: the recipe is usually in the video or caption, not on the page (U39). */
const SOCIAL_HOSTS = ['tiktok.com', 'instagram.com', 'facebook.com', 'fb.watch', 'youtube.com', 'youtu.be', 'threads.net'];

export function isSocialVideoUrl(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return SOCIAL_HOSTS.some((s) => h === s || h.endsWith('.' + s));
  } catch {
    return false;
  }
}

/**
 * Links to a conversation in an AI chat (ChatGPT, Gemini, Claude): the page holds no recipe data, only the
 * chat, and loads it in the browser. The link import does not fetch them and points to the chat import (decision 227).
 */
const CHAT_HOSTS = ['chatgpt.com', 'chat.openai.com', 'gemini.google.com', 'claude.ai'];

export function isChatShareUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const h = u.hostname.toLowerCase().replace(/^www\./, '');
    if (h === 'g.co' && /^\/gemini\//i.test(u.pathname)) return true;
    return CHAT_HOSTS.some((s) => h === s || h.endsWith('.' + s));
  } catch {
    return false;
  }
}

export function isKptnCookUrl(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h === 'kptncook.com' || h.endsWith('.kptncook.com');
  } catch {
    return false;
  }
}

export interface LinkExtraction {
  /** Unique http(s) links in order of appearance. */
  urls: string[];
  /**
   * Entries (recipe titles / ids) that have no link at all, e.g. rows of a data
   * export that only contain ids and titles. They cannot be imported automatically.
   */
  unresolved: string[];
}

const TITLE_KEYS = /^(title|name|titel|recipe_?title|recipe_?name|recipe)$/i;
const ID_KEYS = /^(id|_id|recipe_?id|uid|slug)$/i;

function decodeEntities(s: string): string {
  return s.replace(/&amp;/gi, '&').replace(/&#x2F;/gi, '/').replace(/&quot;/gi, '"').replace(/&#39;/g, "'");
}

function dedupe(urls: string[]): string[] {
  const seen = new Set<string>();
  return urls.filter((u) => {
    const n = normalizeUrl(u);
    if (seen.has(n)) return false;
    seen.add(n);
    return true;
  });
}

function collectJson(value: unknown, urls: string[], unresolved: string[]): void {
  if (typeof value === 'string') {
    urls.push(...extractUrls(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectJson(v, urls, unresolved);
    return;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const before = urls.length;
    for (const v of Object.values(obj)) collectJson(v, urls, unresolved);
    if (urls.length === before) {
      // An object that looks like a recipe entry but contains no link.
      const titleKey = Object.keys(obj).find((k) => TITLE_KEYS.test(k) && typeof obj[k] === 'string' && (obj[k] as string).trim());
      const idKey = Object.keys(obj).find((k) => ID_KEYS.test(k) && typeof obj[k] === 'string');
      if (titleKey) unresolved.push((obj[titleKey] as string).trim());
      else if (idKey && Object.keys(obj).length >= 2 && /^[\w-]{6,}$/.test(obj[idKey] as string)) {
        unresolved.push(obj[idKey] as string);
      }
    }
  }
}

/** Minimal CSV/TSV/semicolon parser (quotes + doubled quotes, multi line cells). */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0] ?? ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

function collectCsv(text: string, urls: string[], unresolved: string[]): void {
  const rows = parseCsv(text);
  const header = rows[0] ?? [];
  const titleCol = header.findIndex((h) => TITLE_KEYS.test(h.trim()));
  rows.forEach((row, idx) => {
    const found = row.flatMap((c) => extractUrls(c));
    urls.push(...found);
    if (idx > 0 && found.length === 0 && titleCol >= 0) {
      const title = row[titleCol]?.trim();
      if (title) unresolved.push(title);
    }
  });
}

/**
 * Extracts all http(s) links from file / pasted content of any format
 * (.txt .md .csv .json .html). JSON is walked so that links in nested string values
 * and escaped slashes are found; entries with only a title/id are reported separately.
 */
export function extractLinks(content: string, fileName = ''): LinkExtraction {
  const urls: string[] = [];
  const unresolved: string[] = [];
  const name = fileName.toLowerCase();
  const trimmed = content.trim().replace(/^\uFEFF/, '');
  let handled = false;

  if (name.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      collectJson(JSON.parse(trimmed), urls, unresolved);
      handled = true;
    } catch {
      // JSON Lines: one object per line
      const lines = trimmed.split(/\r?\n/).filter(Boolean);
      try {
        for (const l of lines) collectJson(JSON.parse(l), urls, unresolved);
        handled = lines.length > 0;
      } catch {
        urls.length = 0;
        unresolved.length = 0;
      }
    }
  }
  if (!handled && (name.endsWith('.csv') || name.endsWith('.tsv'))) {
    collectCsv(trimmed, urls, unresolved);
    handled = true;
  }
  if (!handled) {
    let text = trimmed;
    if (name.endsWith('.html') || name.endsWith('.htm') || /<a\s/i.test(text)) {
      const hrefs = [...text.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => decodeEntities(m[1]!));
      text = `${hrefs.join('\n')}\n${decodeEntities(text)}`;
    }
    urls.push(...extractUrls(text.replace(/\\\//g, '/')));
  }
  return { urls: dedupe(urls), unresolved: [...new Set(unresolved)] };
}
