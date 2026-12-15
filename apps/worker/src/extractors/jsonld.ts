import type { RecipeExtractor, ImportedRecipe } from '@recip/shared';
// The schema.org mapping lives in packages/shared (decision 223), deep import keeps the bundle small.
import {
  collectRecipes,
  parseJsonLdBlocks,
  recipeCompleteness,
  recipeFieldsFromJsonLd,
} from '../../../../packages/shared/src/domain/import/recipe-jsonld';
import { finishRecipe, metaContent, parseHtml } from '../lib/html';
import { cleanText } from '../lib/text';

export {
  collectRecipes,
  parseJsonLdBlocks,
  stepImagesOf,
  stepsWithImagesFrom,
  type ExtractedStep,
} from '../../../../packages/shared/src/domain/import/recipe-jsonld';

type Json = Record<string, unknown>;

/** The shared mapping plus the page fallbacks: og:title or host as title, og:image, source name, language. */
export function recipeFromJsonLdNode(node: Json, root: ReturnType<typeof parseHtml>, url: URL, extractor: string): ImportedRecipe | null {
  const fields = recipeFieldsFromJsonLd(node, url, extractor);
  if (!fields) return null;
  return finishRecipe(
    { ...fields, title: fields.title || cleanText(metaContent(root, 'og:title')) || url.hostname },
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
  for (const node of recipes) {
    const r = recipeFromJsonLdNode(node, root, url, extractor);
    if (r && (!best || recipeCompleteness(r) > recipeCompleteness(best))) best = r;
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
