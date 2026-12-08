import type { SyncRecord } from './base';

/** One rating per (recipe, person). id = `${recipeId}:${profileId}`. */
export interface Rating extends SyncRecord {
  recipeId: string;
  profileId: string;
  stars: number;
}

/** One record per note (shared between both persons). */
export interface Note extends SyncRecord {
  recipeId: string;
  text: string;
  profileId?: string;
  createdAt: string;
}

/** One record per cooking event. */
export interface CookLogEntry extends SyncRecord {
  recipeId: string;
  cookedAt: string;
  profileId?: string;
  servings?: number;
}

/** Shared favourite flag. id = recipeId; un-favouriting sets `deleted: true`. */
export interface Favorite extends SyncRecord {
  recipeId: string;
}

/** A user-defined recipe collection ("Meal Prep", "Für Gäste" ...). */
export interface RecipeCollection extends SyncRecord {
  name: string;
  emoji?: string;
  color?: string;
  createdAt: string;
}

/** One record per recipe ↔ collection assignment. id = `${collectionId}:${recipeId}`. */
export interface CollectionEntry extends SyncRecord {
  collectionId: string;
  recipeId: string;
}

/**
 * Shared key/value settings. Examples:
 *  - { id: 'profile:<uuid>', type: 'profile', value: { name } }
 *  - { id: 'cuisine:<id>', type: 'cuisine', value: { label, color, hidden } }
 */
export interface SharedSetting extends SyncRecord {
  type: string;
  value: unknown;
}

export interface Profile {
  id: string;
  name: string;
}

/** Planned: meal planner (not implemented in v1). */
export interface MealPlanEntry extends SyncRecord {
  date: string;
  recipeId: string;
  servings?: number;
  slot?: string;
}

/** Planned: pantry ("haben wir da"). */
export interface PantryItem extends SyncRecord {
  ingredientId?: string;
  text: string;
  amount?: number;
  unit?: string;
}
