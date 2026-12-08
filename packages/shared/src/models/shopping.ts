import type { SyncRecord } from './base';

export interface ShoppingItem extends SyncRecord {
  /** Display name. */
  text: string;
  ingredientId?: string;
  amount?: number;
  unit?: string;
  /** Recipes this item came from. */
  recipeIds?: string[];
  checked: boolean;
  createdAt?: string;
}
