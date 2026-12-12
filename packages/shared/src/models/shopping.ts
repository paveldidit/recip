import type { SyncRecord } from './base';

export interface ShoppingItem extends SyncRecord {
  /** Display name. */
  text: string;
  ingredientId?: string;
  amount?: number;
  /** Upper value of a range ("2–3 Eier"), decision 109. */
  amountMax?: number;
  unit?: string;
  /** Recipes this item came from. */
  recipeIds?: string[];
  checked: boolean;
  createdAt?: string;
  /** Profile id of the person who put it on the list (optional, newer app versions). */
  addedBy?: string;
}
