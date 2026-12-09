import type { ImportedRecipe } from '../models/imported-recipe';
import type { ClassificationSuggestion } from './classifier';

export type AiCapability =
  | 'recipe-from-images'
  | 'fix-import'
  | 'substitutions'
  | 'recipes-from-leftovers'
  | 'classify';

/**
 * AI features via the Cloudflare worker (`/ai/...`). The API key only lives as
 * worker secret. v1 ships an implementation that reports "not available";
 * the UI only shows AI buttons for available capabilities.
 */
export interface AiService {
  capabilities(): Promise<AiCapability[]>;
  recipeFromImages(images: Blob[]): Promise<ImportedRecipe>;
  fixImport(recipe: ImportedRecipe): Promise<ImportedRecipe>;
  substitutions(ingredientName: string, recipeTitle?: string): Promise<string[]>;
  recipesFromLeftovers(ingredients: string[]): Promise<ImportedRecipe[]>;
  classify(recipe: ImportedRecipe): Promise<ClassificationSuggestion>;
}

export class AiUnavailableError extends Error {
  constructor() {
    super('AI service not configured');
    this.name = 'AiUnavailableError';
  }
}
