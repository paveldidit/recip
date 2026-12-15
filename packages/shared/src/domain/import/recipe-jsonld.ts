import type { ImportedIngredientLine, ImportedRecipe, ImportedStepImage } from '../../models';
import { absoluteUrl, cleanLines, cleanText, compact, parseDuration, parseYield, toList } from './source-text';

/**
 * schema.org/Recipe (JSON-LD) → ImportedRecipe fields, without anything from the surrounding HTML
 * (decision 223). The worker adds its page fallbacks (og:title, og:image, source name, language);
 * the on-device import from a pasted AI-chat answer uses the fields as they are.
 */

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

/** Parses the text of `<script type="application/ld+json">` blocks; broken blocks are skipped. */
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

function imageFrom(value: unknown, base: URL | undefined): string | undefined {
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
export function stepsWithImagesFrom(value: unknown, base: URL | undefined, depth = 0): ExtractedStep[] {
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

/** ImportedRecipe without the fields a source adds (URL, source name, language). `title` may be empty. */
export type JsonLdRecipeFields = Omit<ImportedRecipe, 'sourceUrl' | 'sourceName' | 'language'>;

/**
 * One schema.org Recipe node → recipe fields. `base` resolves relative image URLs (a page's URL);
 * without it only absolute ones are kept. Returns null when the node has neither a title nor ingredients.
 */
export function recipeFieldsFromJsonLd(node: Json, base: URL | undefined, extractor: string): JsonLdRecipeFields | null {
  const title = cleanText(node['name'] ?? node['headline']);
  const ingredients = ingredientsFrom(node['recipeIngredient'] ?? node['ingredients']);
  const extracted = stepsWithImagesFrom(node['recipeInstructions'], base);
  const steps = extracted.map((s) => s.text);
  if (!title && !ingredients.length) return null;

  const prep = parseDuration(node['prepTime']);
  const cook = parseDuration(node['cookTime']);
  const total = parseDuration(node['totalTime']) ?? (prep && cook ? prep + cook : undefined);
  const description = cleanText(node['description']);

  return compact({
    title,
    description: description || undefined,
    imageUrl: imageFrom(node['image'], base),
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
  });
}

/** How complete a recipe is: used to pick the best of several Recipe nodes. */
export function recipeCompleteness(r: Pick<ImportedRecipe, 'ingredients' | 'steps'>): number {
  return r.ingredients.length * 2 + r.steps.length;
}
