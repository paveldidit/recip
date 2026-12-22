import type { Diet, SyncRecord } from './base';

/**
 * "Einkaufen als" (decision 253): this ingredient is a part of another one that is bought
 * instead ("Zitronensaft" → Zitrone). The shopping list converts parts into pieces of the
 * product only when it shows the rows; records keep their ingredient.
 */
export interface BuyAs {
  /** Ingredient that is bought ("lemon"). It must not have a `buyAs` itself (no chains). */
  id: string;
  /**
   * Which part of the product this is ("juice", "zest", "yolk", "white", see config `buyAsParts`).
   * Parts of one product come from the same pieces: the piece count is the maximum over the parts.
   * Ingredients with the same part are summed. Any other string works (label = ingredient name).
   */
  part: string;
  /** What one piece yields (45 ml juice, 1 EL zest, 1 yolk). No unit = a count. Missing = counts only. */
  perPiece?: { amount: number; unit?: string };
  /** Buy the product organic for this part (zest, decision 253). */
  organic?: boolean;
}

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
  /** Bought as another ingredient on the shopping list (decision 253). */
  buyAs?: BuyAs;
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
  /**
   * "Einkaufen als" (decision 253). `false` = "Wie im Rezept": switches a preset of the base
   * catalog off. Missing = as in the base catalog.
   */
  buyAs?: BuyAs | false;
}
