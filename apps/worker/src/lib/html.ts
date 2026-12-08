import { parse, HTMLElement, TextNode, type Node } from 'node-html-parser';
import type { ImportedRecipe } from '@recip/shared';
import { absoluteUrl, cleanText, decodeEntities } from './text';

/*
 * HTML parsing: node-html-parser – pure JS, ~50 kB, no DOM/native deps, so the same
 * code runs in workerd and Node/vitest (linkedom/jsdom are far heavier).
 */

let lastHtml: string | undefined;
let lastRoot: HTMLElement | undefined;

/** Parses once per page: extractors for the same HTML string share the tree (never mutate it). */
export function parseHtml(html: string): HTMLElement {
  if (lastRoot && lastHtml === html) return lastRoot;
  lastRoot = parse(html, { blockTextElements: { script: true, style: true, noscript: false } });
  lastHtml = html;
  return lastRoot;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

/** Visible text of a node with a space between elements (so `<b>1</b><i>cup</i>` → "1 cup"). */
export function textOf(node: Node): string {
  const parts: string[] = [];
  const walk = (n: Node) => {
    if (n instanceof TextNode) {
      parts.push(n.rawText);
    } else if (n instanceof HTMLElement) {
      if (SKIP_TAGS.has(n.tagName)) return;
      if (n.tagName === 'BR') parts.push(' ');
      parts.push(' ');
      n.childNodes.forEach(walk);
      parts.push(' ');
    }
  };
  walk(node);
  return cleanText(parts.join('').replace(/</g, '&lt;')).replace(/\s+([,.;:!?)])/g, '$1').replace(/\(\s+/g, '(');
}

export function metaContent(root: HTMLElement, key: string): string | undefined {
  const el = root.querySelector(`meta[property="${key}"]`) ?? root.querySelector(`meta[name="${key}"]`);
  const v = el?.getAttribute('content');
  return v ? cleanText(decodeEntities(v)) || undefined : undefined;
}

export function pageLanguage(root: HTMLElement): 'de' | 'en' | undefined {
  const lang = root.querySelector('html')?.getAttribute('lang')?.toLowerCase();
  if (lang?.startsWith('de')) return 'de';
  if (lang?.startsWith('en')) return 'en';
  return undefined;
}

const KNOWN_SOURCES: [suffix: string, name: string][] = [
  ['chefkoch.de', 'Chefkoch'],
  ['pickuplimes.com', 'Pickup Limes'],
  ['kptncook.com', 'KptnCook'],
];

export function sourceNameFor(url: URL, root: HTMLElement): string {
  const host = url.hostname.toLowerCase();
  for (const [suffix, name] of KNOWN_SOURCES) {
    if (host === suffix || host.endsWith('.' + suffix)) return name;
  }
  return metaContent(root, 'og:site_name') ?? host.replace(/^www\./, '');
}

/** Fields every extractor fills in the same way (source, language, fallback image). */
export function finishRecipe(
  partial: Omit<ImportedRecipe, 'sourceUrl' | 'sourceName' | 'language'> & { imageUrl?: string },
  root: HTMLElement,
  url: URL,
): ImportedRecipe {
  const lang = pageLanguage(root);
  const imageUrl = partial.imageUrl ?? absoluteUrl(metaContent(root, 'og:image'), url);
  const recipe: ImportedRecipe = {
    ...partial,
    sourceUrl: url.toString(),
    sourceName: sourceNameFor(url, root),
    ...(lang ? { language: lang } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
  const warnings = [...(partial.warnings ?? [])];
  if (!recipe.steps.length) warnings.push('no-steps');
  if (!recipe.ingredients.length) warnings.push('no-ingredients');
  if (warnings.length) recipe.warnings = warnings;
  return recipe;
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
