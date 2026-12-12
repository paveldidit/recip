import type { RecipeExtractor, ImportedRecipe, ImportedIngredientLine, ImportedStepImage } from '@recip/shared';
import { compact, finishRecipe, metaContent, parseHtml } from '../lib/html';
import { absoluteUrl, cleanLines, cleanText, parseDuration, parseYield, toList } from '../lib/text';

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function hasType(node: Json, type: string): boolean {
  const t = node['@type'];
  return (Array.isArray(t) ? t : [t]).some((x) => typeof x === 'string' && x.replace(/^.*[/#]/, '').toLowerCase() === type.toLowerCase());
}

/** Collects every Recipe node from parsed JSON-LD (arrays, @graph, nested mainEntity …). */
export function collectRecipes(node: unknown, out: Json[] = [], depth = 0): Json[] {
  if (depth > 6) return out;
  if (Array.isArray(node)) {
    node.forEach((n) => collectRecipes(n, out, depth + 1));
  } else if (isObj(node)) {
    if (hasType(node, 'Recipe')) out.push(node);
    for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item', 'hasPart']) {
      if (key in node) collectRecipes(node[key], out, depth + 1);
    }
  }
  return out;
}

export function parseJsonLdBlocks(raw: string[]): unknown[] {
  const blocks: unknown[] = [];
  for (const text of raw) {
    const cleaned = text
      .replace(/^\s*<!--/, '')
      .replace(/-->\s*$/, '')
      .replace(/^\s*\/\/\s*<!\[CDATA\[|\/\/\s*\]\]>\s*$/g, '')
      // raw control characters are illegal inside JSON strings but common on real sites
      .replace(/\p{Cc}+/gu, ' ')
      .trim();
    if (!cleaned) continue;
    try {
      blocks.push(JSON.parse(cleaned));
    } catch {
      /* ignore broken block, try the others */
    }
  }
  return blocks;
}

function imageFrom(value: unknown, base: URL): string | undefined {
  if (typeof value === 'string') return absoluteUrl(value, base);
  if (Array.isArray(value)) {
    for (const v of value) {
      const r = imageFrom(v, base);
      if (r) return r;
    }
    return undefined;
  }
  if (isObj(value)) return imageFrom(value['url'] ?? value['contentUrl'] ?? value['@id'], base);
  return undefined;
}

export interface ExtractedStep {
  text: string;
  /** Absolute URL of the step photo (`HowToStep.image`), if the page has one. */
  image?: string;
}

/**
 * recipeInstructions: string | HowToStep | HowToSection | arrays thereof → flat list of steps,
 * each with the photo of its HowToStep (`image`: URL, ImageObject or array).
 * Sections (HowToSection.itemListElement) are flattened; a photo of a whole section is not used.
 */
export function stepsWithImagesFrom(value: unknown, base: URL, depth = 0): ExtractedStep[] {
  if (depth > 5 || value == null) return [];
  if (typeof value === 'string') return cleanLines(value).map((text) => ({ text }));
  if (Array.isArray(value)) return value.flatMap((v) => stepsWithImagesFrom(v, base, depth + 1));
  if (isObj(value)) {
    if (Array.isArray(value['itemListElement'])) return stepsWithImagesFrom(value['itemListElement'], base, depth + 1);
    const text = cleanText(value['text'] ?? value['description'] ?? value['name']);
    if (!text) return [];
    const image = imageFrom(value['image'], base);
    return [image && /^https?:/i.test(image) ? { text, image } : { text }];
  }
  return [];
}

/** Step photos in the import contract (index into `steps`). */
export function stepImagesOf(steps: ExtractedStep[]): ImportedStepImage[] {
  return steps.flatMap((s, step) => (s.image ? [{ step, url: s.image }] : []));
}

function ingredientsFrom(value: unknown): ImportedIngredientLine[] {
  const list = typeof value === 'string' ? cleanLines(value) : Array.isArray(value) ? value : [];
  return list
    .map((v) => (isObj(v) ? cleanText(v['text'] ?? v['name']) : cleanText(v)))
    .filter(Boolean)
    .map((text) => ({ text }));
}

export function recipeFromJsonLdNode(node: Json, root: ReturnType<typeof parseHtml>, url: URL, extractor: string): ImportedRecipe | null {
  const title = cleanText(node['name'] ?? node['headline']);
  const ingredients = ingredientsFrom(node['recipeIngredient'] ?? node['ingredients']);
  const extracted = stepsWithImagesFrom(node['recipeInstructions'], url);
  const steps = extracted.map((s) => s.text);
  if (!title && !ingredients.length) return null;

  const prep = parseDuration(node['prepTime']);
  const cook = parseDuration(node['cookTime']);
  const total = parseDuration(node['totalTime']) ?? (prep && cook ? prep + cook : undefined);
  const description = cleanText(node['description']);

  return finishRecipe(
    compact({
      title: title || cleanText(metaContent(root, 'og:title')) || url.hostname,
      description: description || undefined,
      imageUrl: imageFrom(node['image'], url),
      ...parseYield(node['recipeYield']),
      prepTimeMin: prep,
      cookTimeMin: cook,
      totalTimeMin: total,
      ingredients,
      steps,
      stepImages: stepImagesOf(extracted),
      cuisineHints: toList(node['recipeCuisine']),
      categoryHints: toList(node['recipeCategory']),
      keywords: toList(node['keywords']),
      extractor,
    }),
    root,
    url,
  );
}

/** Picks the most complete Recipe among all JSON-LD blocks of the page. */
export function extractFromJsonLd(html: string, url: URL, extractor = 'json-ld'): ImportedRecipe | null {
  const root = parseHtml(html);
  const raw = root.querySelectorAll('script[type="application/ld+json"]').map((s) => s.rawText);
  const recipes = collectRecipes(parseJsonLdBlocks(raw));
  let best: ImportedRecipe | null = null;
  const score = (r: ImportedRecipe) => r.ingredients.length * 2 + r.steps.length;
  for (const node of recipes) {
    const r = recipeFromJsonLdNode(node, root, url, extractor);
    if (r && (!best || score(r) > score(best))) best = r;
  }
  return best;
}

export const jsonLdExtractor: RecipeExtractor = {
  id: 'json-ld',
  name: 'schema.org JSON-LD',
  order: 100,
  matches: () => true,
  async extract(html, url) {
    return extractFromJsonLd(html, url);
  },
};
