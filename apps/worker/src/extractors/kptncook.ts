import type { RecipeExtractor } from '@recip/shared';
import { ImportError } from '../lib/errors';
import { extractFromJsonLd } from './jsonld';
import { microdataExtractor } from './microdata';

/**
 * KptnCook: only publicly served share pages are read (schema.org data embedded in the page).
 * No private API, no login. If the page carries no usable ingredients + steps (the app keeps
 * the full recipe behind its paywall/app) the import is reported as `unsupported-source`
 * with `redirect: 'screenshot'`, so the app can offer the screenshot/OCR import instead.
 * See apps/worker/KPTNCOOK.md.
 */
export const kptncookExtractor: RecipeExtractor = {
  id: 'kptncook',
  name: 'KptnCook share page',
  order: 10,
  matches: (url) => /(^|\.)kptncook\.com$/i.test(url.hostname),
  async extract(html, url) {
    const recipe = extractFromJsonLd(html, url, 'kptncook') ?? (await microdataExtractor.extract(html, url));
    if (recipe && recipe.ingredients.length > 0 && recipe.steps.length > 0) {
      return { ...recipe, extractor: 'kptncook' };
    }
    throw new ImportError(
      'unsupported-source',
      'KptnCook share pages do not contain the full recipe. Use the screenshot import.',
      'screenshot',
    );
  },
};
