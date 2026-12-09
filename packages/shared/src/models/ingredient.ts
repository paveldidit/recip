import type { Diet, SyncRecord } from './base';

export interface Ingredient {
  /** Stable id, e.g. "zucchini". */
  id: string;
  /** German display name. */
  name: string;
  /** German + English synonyms incl. plural forms. */
  synonyms: string[];
  /** Category id (see config `ingredientCategories`), used for shopping list sorting later. */
  category: string;
  diet: Diet;
  /** Pantry staple (salt, pepper, oil, water, sugar, flour, basic spices). */
  isStaple: boolean;
  /** Density in g per ml for converting volume (cups) of dry goods into grams. */
  densityGPerMl?: number;
  /** Approximate weight of one piece in g (optional, for future use). */
  pieceWeightG?: number;
}

/**
 * User additions/overrides to the base catalog (synced collection `ingredientsCustom`).
 * Record id = ingredient id. Fields present here win over the base catalog.
 * `addSynonyms` are appended (learned mappings).
 */
export interface IngredientCustom extends SyncRecord {
  name?: string;
  synonyms?: string[];
  addSynonyms?: string[];
  category?: string;
  diet?: Diet;
  isStaple?: boolean;
  densityGPerMl?: number;
}
