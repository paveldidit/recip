import type { ImportedRecipe } from '../models/imported-recipe';

/**
 * A recipe source in the worker. Specific extractors (e.g. KptnCook) are tried
 * first, then JSON-LD, then Microdata, then the heuristic extractor.
 * New source = new file + fixture test + registry entry.
 */
export interface RecipeExtractor {
  id: string;
  name: string;
  /** Lower runs first. Specific extractors < 100, generic ones ≥ 100. */
  order?: number;
  matches(url: URL): boolean;
  extract(html: string, url: URL): Promise<ImportedRecipe | null>;
}
