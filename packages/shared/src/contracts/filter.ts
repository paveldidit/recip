import type { Ingredient } from '../models/ingredient';
import type { Recipe } from '../models/recipe';

/** A recipe enriched with per-user derived data. Used by filters, sorts, random and leftovers. */
export interface RecipeView {
  recipe: Recipe;
  isFavorite: boolean;
  /** Average of all persons' ratings, undefined if unrated. */
  avgRating?: number;
  myRating?: number;
  lastCookedAt?: string;
  cookCount: number;
  collectionIds: string[];
}

export interface CuisineOption {
  id: string;
  label: string;
}

export interface FilterContext {
  cuisines: CuisineOption[];
  collections: { id: string; label: string }[];
  /** Effective ingredient lookup by id. */
  ingredient(id: string): Ingredient | undefined;
  now: Date;
}

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDefinition<V = unknown> {
  id: string;
  /** German label (from i18n). */
  label: string;
  type: 'toggle' | 'multi' | 'range' | 'single';
  order?: number;
  options?: (ctx: FilterContext) => FilterOption[];
  /** For range filters. */
  /** For range filters. `presets` are shown as quick choices above the slider. */
  range?: { min: number; max: number; step: number; unit: string; presets?: number[] };
  /** Whether the given value actually restricts the result. */
  isActive(value: V | undefined): boolean;
  predicate(view: RecipeView, value: V, ctx: FilterContext): boolean;
  /** Short chip text for an active value. */
  chipLabel(value: V, ctx: FilterContext): string;
}

/** Map of filterId → value. */
export type FilterState = Record<string, unknown>;

export interface SortDefinition {
  id: string;
  label: string;
  order?: number;
  compare(a: RecipeView, b: RecipeView): number;
}
