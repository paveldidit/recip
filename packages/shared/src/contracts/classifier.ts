import type { Diet, Temperature } from '../models/base';
import type { Ingredient } from '../models/ingredient';
import type { RecipeIngredient } from '../models/recipe';

export interface ClassifierInput {
  title: string;
  description?: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  tags: string[];
  cuisineHints?: string[];
  categoryHints?: string[];
  language: 'de' | 'en';
}

export interface ClassifierContext {
  ingredient(id: string): Ingredient | undefined;
  cuisineIds: string[];
}

export interface ClassificationSuggestion {
  diet?: Diet;
  cuisine?: string;
  temperature?: Temperature;
  mealType?: string[];
  tags?: string[];
}

/**
 * Rule-based suggestion for diet, cuisine, hot/cold ... Later an AI-backed
 * classifier can be registered too. Results of all classifiers are merged in
 * registry order (first defined value wins per field).
 */
export interface Classifier {
  id: string;
  order?: number;
  classify(input: ClassifierInput, ctx: ClassifierContext): ClassificationSuggestion;
}
