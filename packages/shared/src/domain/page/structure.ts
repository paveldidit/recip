/**
 * Structure report of a web page (developer tool, see docs/extending/page-structure.md).
 *
 * Lists which data blocks a page contains (JSON-LD, Microdata, embedded JSON such as __NEXT_DATA__,
 * window.__STATE__ = {…}, image lists) and the NAMES and TYPES of their fields. It never returns
 * values: no texts, no numbers, no URLs, no ids. Strings are reported as a kind ("text", "url-image",
 * "date" …), object keys that look like data (ids, words with spaces or umlauts) are replaced by
 * placeholders. The report is meant to be copied and sent to a developer, so a recipe extractor can
 * be written against invented data of the same shape.
 *
 * Works on plain strings (regular expressions, no DOM), so it runs in the browser, the worker and tests.
 */

export const PAGE_STRUCTURE_VERSION = 1;

/** Upper bound for the analysed HTML (larger input is cut). */
export const MAX_STRUCTURE_INPUT = 5 * 1024 * 1024;

const MAX_DEPTH = 9;
const MAX_LINES = 700;
const MAX_ARRAY_SAMPLE = 25;

// ---------------------------------------------------------------- shapes

type Shape =
  | { k: 'prim'; kinds: Set<string> }
  | { k: 'array'; min: number; max: number; of?: Shape }
  /** `seen`: in how many of the `count` merged objects a key occurs. */
  | { k: 'object'; keys: Map<string, Shape>; seen: Map<string, number>; count: number }
  | { k: 'map'; min: number; max: number; of?: Shape };

const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif|heic)(?:$|[?#])/i;

/** Kind of a string value – the value itself is never kept. */
function stringKind(s: string): string {
  const t = s.trim();
  if (!t) return 'empty';
  if (/^(https?:)?\/\//i.test(t) || /^\/[\w-]/.test(t)) return IMAGE_EXT.test(t) || /\/images?\//i.test(t) ? 'url-image' : 'url';
  if (/^data:image\//i.test(t)) return 'data-image';
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return 'date';
  if (/^P(?:\d+[YMWD])*(?:T(?:\d+[HMS])+)?$/.test(t) && t.length > 1) return 'duration';
  if (/^-?\d+(?:[.,]\d+)?$/.test(t)) return 'number-text';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t) || /^[0-9a-f]{16,}$/i.test(t)) return 'id';
  if (/<\/?[a-z][^>]*>/i.test(t)) return 'html';
  return t.length > 80 ? 'text:long' : 'text';
}

/** A key that is a field name ("recipeIngredient", "@type", "image_url") – not data. */
const NAME_KEY = /^[A-Za-z_$@][\w$@:.-]{0,47}$/;

function safeKey(key: string): string {
  if (/^\d+$/.test(key)) return '<number>';
  if (/^[0-9a-f-]{8,}$/i.test(key) || (/\d/.test(key) && /^[A-Za-z0-9_-]{12,}$/.test(key))) return '<id>';
  return NAME_KEY.test(key) ? key : '<key>';
}

/** schema.org type names ("Recipe", "HowToStep") are structure, not content. */
const TYPE_NAME = /^(https?:\/\/schema\.org\/)?[A-Z][A-Za-z]{1,40}$/;

function prim(kind: string): Shape {
  return { k: 'prim', kinds: new Set([kind]) };
}

function shapeOf(value: unknown, depth = 0, parentKey = ''): Shape {
  if (value === null) return prim('null');
  if (typeof value === 'string') {
    if (parentKey === '@type' && TYPE_NAME.test(value)) return prim(`type:${value.replace(/^https?:\/\/schema\.org\//, '')}`);
    return prim(stringKind(value));
  }
  if (typeof value === 'number') return prim('number');
  if (typeof value === 'boolean') return prim('bool');
  if (depth >= MAX_DEPTH) return prim(Array.isArray(value) ? 'array…' : 'object…');
  if (Array.isArray(value)) {
    let of: Shape | undefined;
    for (const item of value.slice(0, MAX_ARRAY_SAMPLE)) of = merge(of, shapeOf(item, depth + 1, parentKey === '@type' ? '@type' : ''));
    return { k: 'array', min: value.length, max: value.length, ...(of ? { of } : {}) };
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    const named = entries.filter(([k]) => safeKey(k) === k).length;
    // an object used as a map (keys are ids, numbers or words): one shape for all values
    if (entries.length > 0 && named < entries.length / 2) {
      let of: Shape | undefined;
      for (const [, v] of entries.slice(0, MAX_ARRAY_SAMPLE)) of = merge(of, shapeOf(v, depth + 1));
      return { k: 'map', min: entries.length, max: entries.length, ...(of ? { of } : {}) };
    }
    const keys = new Map<string, Shape>();
    for (const [k, v] of entries) {
      const sk = safeKey(k);
      keys.set(sk, merge(keys.get(sk), shapeOf(v, depth + 1, k)));
    }
    return { k: 'object', keys, seen: new Map([...keys.keys()].map((k) => [k, 1])), count: 1 };
  }
  return prim(typeof value);
}

function merge(a: Shape | undefined, b: Shape): Shape {
  if (!a) return b;
  if (a.k === 'prim' && b.k === 'prim') return { k: 'prim', kinds: new Set([...a.kinds, ...b.kinds]) };
  if ((a.k === 'array' && b.k === 'array') || (a.k === 'map' && b.k === 'map')) {
    const of = b.of ? merge(a.of, b.of) : a.of;
    return { k: a.k, min: Math.min(a.min, b.min), max: Math.max(a.max, b.max), ...(of ? { of } : {}) };
  }
  if (a.k === 'object' && b.k === 'object') {
    const keys = new Map(a.keys);
    const seen = new Map(a.seen);
    for (const [k, v] of b.keys) {
      keys.set(k, merge(keys.get(k), v));
      seen.set(k, (seen.get(k) ?? 0) + (b.seen.get(k) ?? 1));
    }
    return { k: 'object', keys, seen, count: a.count + b.count };
  }
  // different kinds (e.g. string or object): keep both as a union of labels
  return { k: 'prim', kinds: new Set([label(a), label(b)].flatMap((l) => l.split(' | '))) };
}

function range(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}

function label(s: Shape): string {
  switch (s.k) {
    case 'prim':
      return [...s.kinds].sort().join(' | ');
    case 'array':
      return `array(${range(s.min, s.max)})${s.of ? ` of ${s.of.k === 'prim' ? label(s.of) : s.of.k}` : ''}`;
    case 'map':
      return `map(${range(s.min, s.max)} entries)${s.of ? ` of ${s.of.k === 'prim' ? label(s.of) : s.of.k}` : ''}`;
    case 'object':
      return 'object';
  }
}

/** Indented lines "key: kind" of a shape. */
export function formatShape(s: Shape, indent = '', out: string[] = []): string[] {
  const child = (sub: Shape | undefined) => {
    if (!sub) return;
    if (sub.k === 'object') formatShape(sub, indent + '  ', out);
    else if ((sub.k === 'array' || sub.k === 'map') && sub.of && sub.of.k !== 'prim') formatShape(sub, indent, out);
  };
  if (s.k === 'object') {
    for (const [k, v] of [...s.keys.entries()].sort(([a], [b]) => keyOrder(a) - keyOrder(b) || a.localeCompare(b))) {
      out.push(`${indent}${k}: ${label(v)}${(s.seen.get(k) ?? 0) < s.count ? ` (in ${s.seen.get(k) ?? 0} of ${s.count})` : ''}`);
      if (v.k === 'object') formatShape(v, indent + '  ', out);
      else if ((v.k === 'array' || v.k === 'map') && v.of && v.of.k !== 'prim') child(v.of);
    }
  } else if ((s.k === 'array' || s.k === 'map') && s.of && s.of.k !== 'prim') {
    child(s.of);
  }
  return out;
}

const keyOrder = (k: string) => (k.startsWith('@') ? 0 : 1);

/** The shape of any JSON value as text lines (used by tests and the report). */
export function describeJson(value: unknown): string[] {
  const s = shapeOf(value);
  if (s.k === 'prim') return [label(s)];
  const head = s.k === 'object' ? [] : [label(s)];
  return [...head, ...formatShape(s, s.k === 'object' ? '' : '  ')];
}

// ---------------------------------------------------------------- HTML scanning

interface Tag {
  name: string;
  attrs: Record<string, string>;
}

const ATTR = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

function parseAttrs(src: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of src.matchAll(ATTR)) attrs[m[1]!.toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return attrs;
}

function tags(html: string, name: string): Tag[] {
  const re = new RegExp(`<${name}\\b([^>]*)>`, 'gi');
  return [...html.matchAll(re)].map((m) => ({ name, attrs: parseAttrs(m[1] ?? '') }));
}

interface Script {
  attrs: Record<string, string>;
  body: string;
}

function scripts(html: string): Script[] {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].map((m) => ({ attrs: parseAttrs(m[1] ?? ''), body: m[2] ?? '' }));
}

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** The balanced {…} or […] literal starting at `start` (respects strings), or undefined. */
export function balancedLiteral(src: string, start: number): string | undefined {
  const open = src[start];
  if (open !== '{' && open !== '[') return undefined;
  let depth = 0;
  let quote: string | undefined;
  for (let i = start; i < src.length; i++) {
    const c = src[i]!;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = undefined;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  return undefined;
}

export interface EmbeddedData {
  /** Where the data sits: "script#__NEXT_DATA__", "window.__INITIAL_STATE__", "next-flight" … */
  source: string;
  /** Parsed JSON (only used for the shape and for extractors – never printed). */
  value: unknown;
}

const safeName = (s: string) => (/^[\w$.:/+-]{1,60}$/.test(s) ? s : '<name>');

/**
 * Embedded JSON data of a page: <script type="application/json">, `window.X = {…}` / `= JSON.parse("…")`
 * and Next.js flight data (`self.__next_f.push([1,"…"])`). JSON-LD is not included (see `jsonLdBlocks`).
 */
export function embeddedJson(html: string): EmbeddedData[] {
  const out: EmbeddedData[] = [];
  const flight: string[] = [];
  for (const s of scripts(html)) {
    const type = (s.attrs.type ?? '').toLowerCase();
    if (type.includes('ld+json')) continue;
    if (type.includes('json')) {
      const value = tryJson(s.body.trim());
      if (value !== undefined) out.push({ source: `script${s.attrs.id ? `#${safeName(s.attrs.id)}` : `[type=${safeName(type)}]`}`, value });
      continue;
    }
    if (s.attrs.src) continue;
    for (const m of s.body.matchAll(/self\.__next_f\.push\(\[\s*1\s*,\s*("(?:[^"\\]|\\.)*")\s*\]\)/g)) {
      const chunk = tryJson(m[1]!);
      if (typeof chunk === 'string') flight.push(chunk);
    }
    for (const m of s.body.matchAll(/(?:window|self|globalThis)\.([A-Za-z_$][\w$]*)\s*=\s*/g)) {
      const at = m.index + m[0].length;
      const rest = s.body.slice(at, at + 20);
      let value: unknown;
      const parse = /^JSON\.parse\(\s*(["'])/.exec(rest);
      if (parse) {
        const q = parse[1]!;
        const startStr = at + rest.indexOf(q);
        const end = findStringEnd(s.body, startStr);
        if (end > 0) {
          const lit = s.body.slice(startStr, end + 1);
          const str = q === '"' ? tryJson(lit) : tryJson(`"${lit.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`);
          if (typeof str === 'string') value = tryJson(str);
        }
      } else {
        const lit = balancedLiteral(s.body, at);
        if (lit) value = tryJson(lit);
      }
      if (value !== undefined) out.push({ source: `window.${safeName(m[1]!)}`, value });
    }
  }
  if (flight.length) {
    // flight rows look like "5:{…}" or "a:[…]"; every row that is JSON becomes one block
    const rows = flight.join('').split('\n');
    for (const row of rows) {
      const m = /^[0-9a-f]+:(?=[[{])/.exec(row);
      if (!m) continue;
      const value = tryJson(row.slice(m[0].length));
      if (value !== undefined) out.push({ source: 'next-flight', value });
    }
  }
  return out;
}

function findStringEnd(src: string, start: number): number {
  const q = src[start];
  for (let i = start + 1; i < src.length; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === q) return i;
  }
  return -1;
}

/** Parsed JSON-LD blocks (invalid ones are skipped). */
export function jsonLdBlocks(html: string): unknown[] {
  return scripts(html)
    .filter((s) => (s.attrs.type ?? '').toLowerCase().includes('ld+json'))
    .map((s) => tryJson(s.body.trim()))
    .filter((v) => v !== undefined);
}

function ldTypes(value: unknown, out = new Set<string>(), depth = 0): Set<string> {
  if (depth > 6 || !value || typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    value.forEach((v) => ldTypes(v, out, depth + 1));
    return out;
  }
  const o = value as Record<string, unknown>;
  const types = Array.isArray(o['@type']) ? o['@type'] : [o['@type']];
  for (const t of types) if (typeof t === 'string' && TYPE_NAME.test(t)) out.add(t.replace(/^https?:\/\/schema\.org\//, ''));
  for (const v of Object.values(o)) ldTypes(v, out, depth + 1);
  return out;
}

/** Field names that matter for recipes, counted across all embedded data. */
const RECIPE_WORDS = /ingredient|zutat|step|schritt|instruction|direction|preparation|anleitung|serving|portion|yield|title|name|image|img|photo|picture|media|time|duration|minute|nutrition|kcal|calor|unit|measure|quantity|amount|menge|locale|lang|translation|^de$|^en$|recipe|rezept/i;

function collectKeys(value: unknown, counts: Map<string, number>, depth = 0): void {
  if (depth > 14 || !value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const v of value.slice(0, 200)) collectKeys(v, counts, depth + 1);
    return;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const sk = safeKey(k);
    if (sk === k && RECIPE_WORDS.test(k)) counts.set(k, (counts.get(k) ?? 0) + 1);
    collectKeys(v, counts, depth + 1);
  }
}

const FRAMEWORKS: [RegExp, string][] = [
  [/id=["']__NEXT_DATA__["']|\/_next\/static\//, 'next.js'],
  [/self\.__next_f/, 'next.js app router (flight data)'],
  [/__NUXT__|__NUXT_DATA__|\/_nuxt\//, 'nuxt'],
  [/\bng-version=/, 'angular'],
  [/\bdata-v-[0-9a-f]{6,}/, 'vue'],
  [/__remixContext/, 'remix'],
  [/id=["']vike_(pageContext|globalContext)["']/, 'vike'],
  [/__sveltekit|data-sveltekit/, 'sveltekit'],
  [/___gatsby/, 'gatsby'],
  [/webflow/i, 'webflow'],
  [/flutter(_bootstrap|\.js)|main\.dart\.js/, 'flutter web'],
  [/data-reactroot|react-dom|__REACT/i, 'react'],
];

const HINT_WORD = /ingredient|zutat|step|schritt|instruction|anleitung|recipe|rezept|portion|serving|nutrition|naehr|nähr|image|img|teaser|paywall|premium|login|signin|app-?store|google-?play|download|install|open-?app|banner|cookie|consent/i;

function textOf(html: string): string {
  return html
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[#\w]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function siteOf(host: string): string {
  return host.split('.').slice(-2).join('.');
}

function hostOf(url: string, base?: URL): string | undefined {
  try {
    return new URL(url, base ?? 'https://same.invalid/').hostname;
  } catch {
    return undefined;
  }
}

const inc = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const fmtCounts = (m: Map<string, number>, max = 40) =>
  [...m.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([k, n]) => `${k} ×${n}`)
    .join(', ');

export interface StructureOptions {
  /** Address the page was loaded from (only its host is reported). */
  url?: string;
  /** Where the HTML came from, e.g. "pasted" or "worker". */
  origin?: string;
}

/**
 * The structure report as text. Contains only names, types and counts – see the module comment.
 */
export function pageStructureReport(rawHtml: string, opts: StructureOptions = {}): string {
  const cut = rawHtml.length > MAX_STRUCTURE_INPUT;
  const html = cut ? rawHtml.slice(0, MAX_STRUCTURE_INPUT) : rawHtml;
  let base: URL | undefined;
  try {
    base = opts.url ? new URL(opts.url) : undefined;
  } catch {
    base = undefined;
  }
  const lines: string[] = [];
  const add = (l = '') => lines.push(l);

  add(`reciP page structure v${PAGE_STRUCTURE_VERSION}`);
  add(`source: ${opts.origin ?? 'pasted'}${base ? `, host ${base.hostname}, ${base.pathname.split('/').filter(Boolean).length} path segments, ${[...base.searchParams.keys()].length} query parameters (${[...base.searchParams.keys()].map(safeKey).join(', ') || '–'})` : ''}`);
  add(`size: ${html.length} characters${cut ? ' (cut)' : ''}`);

  const text = textOf(html);
  const count = (re: RegExp) => (html.match(re) ?? []).length;
  add(`document: <title> ${/<title\b/i.test(html) ? 'yes' : 'no'}, h1 ×${count(/<h1\b/gi)}, h2 ×${count(/<h2\b/gi)}, h3 ×${count(/<h3\b/gi)}, li ×${count(/<li\b/gi)}, p ×${count(/<p\b/gi)}, button ×${count(/<button\b/gi)}, visible text ${text.length} characters`);
  const appHints = [
    [/app ?store|google play/i, 'app store links'],
    [/(in der|in our|in the|zur) app\b|app (öffnen|herunterladen|laden)|(get|download|open) the app/i, 'asks to open or install the app'],
    [/anmelden|einloggen|log ?in|sign ?in|registrier/i, 'login text'],
    [/premium|abo\b|subscription|freischalten|unlock/i, 'premium / unlock text'],
  ]
    .filter(([re]) => (re as RegExp).test(text))
    .map(([, l]) => l as string);
  add(`text signals: ${appHints.join(', ') || '–'}`);

  const fw = FRAMEWORKS.filter(([re]) => re.test(html)).map(([, n]) => n);
  const shell = text.length < 300 && scripts(html).length > 0;
  add(`frameworks: ${fw.join(', ') || '–'}${shell ? ' – almost no text in the HTML: the content is probably loaded later by JavaScript' : ''}`);

  // meta + link
  const metaKeys = new Map<string, number>();
  for (const m of tags(html, 'meta')) {
    const key = m.attrs.property ?? m.attrs.name ?? m.attrs.itemprop ?? (m.attrs['http-equiv'] ? `http-equiv:${m.attrs['http-equiv']}` : m.attrs.charset !== undefined ? 'charset' : undefined);
    if (key) inc(metaKeys, safeName(key.toLowerCase()));
  }
  add(`meta: ${fmtCounts(metaKeys, 60) || '–'}`);
  const rels = new Map<string, number>();
  for (const l of tags(html, 'link')) for (const r of (l.attrs.rel ?? '').split(/\s+/).filter(Boolean)) inc(rels, safeName(r.toLowerCase()));
  add(`link rel: ${fmtCounts(rels) || '–'}`);

  // scripts
  const all = scripts(html);
  const types = new Map<string, number>();
  const ids: string[] = [];
  for (const s of all) {
    inc(types, `${s.attrs.src !== undefined ? 'external' : 'inline'} ${safeName((s.attrs.type || 'text/javascript').toLowerCase())}`);
    if (s.attrs.id) ids.push(safeName(s.attrs.id));
  }
  add(`scripts: ${fmtCounts(types) || '–'}${ids.length ? `; ids: ${ids.join(', ')}` : ''}`);

  // JSON-LD
  const ld = jsonLdBlocks(html);
  const ldCount = (html.match(/<script\b[^>]*ld\+json/gi) ?? []).length;
  add('');
  add(`JSON-LD: ${ldCount} block(s)${ldCount > ld.length ? `, ${ldCount - ld.length} not valid JSON` : ''}`);
  ld.forEach((v, i) => {
    add(`  [${i + 1}] types: ${[...ldTypes(v)].join(', ') || '–'}`);
    describeJson(v).forEach((l) => add(`    ${l}`));
  });

  // Microdata
  const itemtypes = new Map<string, number>();
  for (const m of html.matchAll(/itemtype=["']([^"']+)["']/gi)) for (const t of m[1]!.split(/\s+/)) inc(itemtypes, safeName(t.replace(/^https?:\/\/schema\.org\//, '')));
  const itemprops = new Map<string, number>();
  for (const m of html.matchAll(/itemprop=["']([^"']+)["']/gi)) for (const p of m[1]!.split(/\s+/)) inc(itemprops, safeName(p));
  add('');
  add(`Microdata: itemtype ${fmtCounts(itemtypes) || '–'}; itemprop ${fmtCounts(itemprops, 60) || '–'}`);

  // embedded JSON
  const emb = embeddedJson(html);
  const keyCounts = new Map<string, number>();
  add('');
  add(`Embedded data: ${emb.length} block(s)`);
  const flight = emb.filter((e) => e.source === 'next-flight');
  const other = emb.filter((e) => e.source !== 'next-flight');
  other.forEach((e, i) => {
    add(`  [${i + 1}] ${e.source} (${JSON.stringify(e.value).length} characters)`);
    describeJson(e.value).forEach((l) => add(`    ${l}`));
    collectKeys(e.value, keyCounts);
  });
  if (flight.length) {
    add(`  next-flight: ${flight.length} JSON rows (${flight.reduce((n, e) => n + JSON.stringify(e.value).length, 0)} characters); shapes of rows with recipe-like field names:`);
    let shown = 0;
    for (const e of flight) {
      const rowKeys = new Map<string, number>();
      collectKeys(e.value, rowKeys);
      collectKeys(e.value, keyCounts);
      if (rowKeys.size < 2 || shown >= 8) continue;
      shown++;
      add(`  [row] (${JSON.stringify(e.value).length} characters)`);
      describeJson(e.value).forEach((l) => add(`    ${l}`));
    }
  }
  add(`  recipe-like field names: ${fmtCounts(keyCounts, 80) || '–'}`);

  // images
  const imgs = tags(html, 'img');
  const pageSite = base ? siteOf(base.hostname) : undefined;
  const imgHosts = new Set<string>();
  const exts = new Map<string, number>();
  const query = new Set<string>();
  let srcset = 0;
  let sameSite = 0;
  let lazy = 0;
  for (const img of imgs) {
    const src = img.attrs.src ?? img.attrs['data-src'] ?? '';
    if (img.attrs.srcset || img.attrs['data-srcset']) srcset++;
    if (img.attrs.loading === 'lazy' || img.attrs['data-src']) lazy++;
    const h = src ? hostOf(src, base) : undefined;
    if (h) {
      imgHosts.add(h);
      if (pageSite && siteOf(h) === pageSite) sameSite++;
    }
    const ext = /\.(\w{2,5})(?:$|[?#])/.exec(src)?.[1]?.toLowerCase();
    inc(exts, ext && /^(jpe?g|png|webp|avif|gif|svg)$/.test(ext) ? ext : src.startsWith('data:') ? 'data-uri' : 'other');
    try {
      for (const k of new URL(src, 'https://same.invalid/').searchParams.keys()) query.add(safeKey(k));
    } catch {
      /* ignore */
    }
  }
  add('');
  add(
    `Images: <img> ×${imgs.length} (srcset ×${srcset}, lazy ×${lazy}), ${imgHosts.size} different host(s)${pageSite ? `, ${sameSite} on the page's own site` : ''}; types ${fmtCounts(exts) || '–'}; query parameters ${[...query].join(', ') || '–'}; <picture> ×${count(/<picture\b/gi)}; og:image ${metaKeys.has('og:image') ? 'yes' : 'no'}`,
  );

  // DOM hints
  const hints = new Map<string, number>();
  for (const m of html.matchAll(/\b(class|id|data-testid|data-test|data-qa)=["']([^"']+)["']/gi)) {
    for (const token of m[2]!.split(/\s+/)) if (HINT_WORD.test(token)) inc(hints, `${m[1]!.toLowerCase() === 'class' ? '.' : m[1]!.toLowerCase() === 'id' ? '#' : `[${m[1]!.toLowerCase()}]`}${safeName(token)}`);
  }
  add(`DOM names with recipe/app words: ${fmtCounts(hints, 60) || '–'}`);

  if (lines.length > MAX_LINES) return [...lines.slice(0, MAX_LINES), `… ${lines.length - MAX_LINES} more lines cut`].join('\n');
  return lines.join('\n');
}
