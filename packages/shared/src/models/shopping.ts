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
  /** When it was put on the list; newer entries stand higher in their group (decision 256). */
  createdAt?: string;
  /**
   * Position among the entries added together (several ingredients of a recipe share one
   * `createdAt`), so they stay in the recipe's order (decision 256). Optional, newer app versions.
   */
  addedIndex?: number;
  /** Profile id of the person who put it on the list (optional, newer app versions). */
  addedBy?: string;
  /**
   * Shop the entry is bought in (decision 244). Missing = "Ohne Laden". An id of a shop that no
   * longer exists also counts as "Ohne Laden". Optional, so older records stay valid.
   */
  storeId?: string;
}

/**
 * A shop for the tabs of the shopping list (decision 244). One record per shop, so two phones
 * can add, rename or move shops at the same time; per shop the last change wins.
 */
export interface Store extends SyncRecord {
  name: string;
  /** Position of the tab, ascending. Ties are sorted by name. */
  order: number;
}
