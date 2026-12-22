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

/** Meals of a day in the meal plan (decision 264). */
export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

/**
 * One planned dish (decision 264). One record per entry, so both phones can plan at the same
 * time; a meal may hold several entries. Either a recipe or a short text ("Reste").
 */
export interface MealPlanEntry extends SyncRecord {
  /** Local day, `YYYY-MM-DD`. */
  date: string;
  /** A `MealSlot`; an unknown value is shown under dinner. */
  slot?: string;
  recipeId?: string;
  /** Free text instead of a recipe. */
  text?: string;
  /** Servings for this entry; missing = the recipe's servings. */
  servings?: number;
  /** Order within the meal (ms timestamp of adding or moving). */
  order?: number;
  /** When "Woche auf die Einkaufsliste" last put this entry on the list (hybrid clock stamp). */
  shoppingAddedAt?: string;
}

/** Planned: pantry ("haben wir da"). */
export interface PantryItem extends SyncRecord {
  ingredientId?: string;
  text: string;
  amount?: number;
  unit?: string;
}
