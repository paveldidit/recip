import type { ImportedRecipe, RecipeExtractor } from '@recip/shared';
// Deep import: pulling the whole shared index into the worker bundle would include large JSON.
import { Registry } from '../../../../packages/shared/src/registry/registry';
import { ImportError } from '../lib/errors';
import { heuristicExtractor } from './heuristic';
import { jsonLdExtractor } from './jsonld';
import { kptncookExtractor } from './kptncook';
import { microdataExtractor } from './microdata';

/**
 * Recipe sources. Add a specific site: new file in this folder (order < 100),
 * a fixture test in test/, and one `register()` line below.
 */
export const extractors = new Registry<RecipeExtractor>('extractors');
extractors.register(kptncookExtractor);
extractors.register(jsonLdExtractor);
extractors.register(microdataExtractor);
extractors.register(heuristicExtractor);

const completeness = (r: ImportedRecipe) => (r.ingredients.length ? 2 : 0) + (r.steps.length ? 1 : 0);

/**
 * Runs matching extractors in order. The first complete result (ingredients + steps) wins;
 * otherwise the most complete partial one is returned (with warnings).
 */
export async function runExtractors(html: string, url: URL, list = extractors.list()): Promise<ImportedRecipe> {
  let best: ImportedRecipe | undefined;
  for (const ex of list) {
    if (!ex.matches(url)) continue;
    let recipe: ImportedRecipe | null;
    try {
      recipe = await ex.extract(html, url);
    } catch (e) {
      if (e instanceof ImportError) throw e;
      continue; // a broken extractor must not block the next one
    }
    if (!recipe || !recipe.title || !recipe.ingredients.length) continue;
    if (recipe.steps.length) return recipe;
    if (!best || completeness(recipe) > completeness(best)) best = recipe;
  }
  if (best) return best;
  throw new ImportError('no-recipe-found', 'no recipe data found on this page');
}
