import { useMemo } from 'react';
import {
  ALL_STORES_TAB,
  aggregateShopping,
  filterByStoreTab,
  matchShoppingText,
  parseShoppingEntry,
  splitShoppingInput,
  uuid,
  type ShoppingItem,
  type ShoppingRow,
  type ShoppingTab,
} from '@recip/shared';
import { repos } from '../repositories';
import { nowStamp } from '../data/device';
import { getCatalog, useCatalog } from './catalog';
import { getLocal } from '../data/kv';
import { useLive } from './live';

export interface NewShoppingEntry {
  text: string;
  ingredientId?: string;
  amount?: number;
  amountMax?: number;
  unit?: string;
  recipeId?: string;
  /** Shop (decision 244); entries from recipes and leftovers come without. */
  storeId?: string;
}

/**
 * Adds entries to the shared shopping list – one record per entry (merge-safe).
 * Frozen contract: used by recipe detail, leftovers and the shopping page.
 */
export async function addToShopping(entries: NewShoppingEntry[]): Promise<void> {
  const createdAt = nowStamp();
  const addedBy = await getLocal('profileId');
  await repos.shopping.putMany(
    entries.map(
      (e, addedIndex) =>
        ({
          id: uuid(),
          text: e.text,
          checked: false,
          createdAt,
          addedIndex,
          ...(addedBy ? { addedBy } : {}),
          ...(e.ingredientId ? { ingredientId: e.ingredientId } : {}),
          ...(e.amount !== undefined ? { amount: e.amount } : {}),
          ...(e.amount !== undefined && e.amountMax !== undefined ? { amountMax: e.amountMax } : {}),
          ...(e.unit ? { unit: e.unit } : {}),
          ...(e.recipeId ? { recipeIds: [e.recipeId] } : {}),
          ...(e.storeId ? { storeId: e.storeId } : {}),
        }) as ShoppingItem,
    ),
  );
}

export function useShoppingItems(): ShoppingItem[] | undefined {
  return useLive(() => repos.shopping.all(), []);
}

let checkQueue: Promise<unknown> = Promise.resolve();

/**
 * Sets `checked` on all given records (a combined row may have several). Calls run one
 * after the other, so quick taps are stored in the order they were made (decision 232).
 */
export function setChecked(ids: string[], checked: boolean): Promise<void> {
  const run = checkQueue.then(async () => {
    const items = await repos.shopping.getMany(ids);
    await repos.shopping.putMany(items.filter((i) => i.checked !== checked).map((i) => ({ ...i, checked })));
  });
  checkQueue = run.catch(() => undefined);
  return run;
}

export async function removeShoppingItems(ids: string[]): Promise<void> {
  await repos.shopping.removeMany(ids);
}

/** Records shown in a tab (decision 244); 'all' = every record. */
async function itemsOfTab(tab: ShoppingTab): Promise<ShoppingItem[]> {
  const all = await repos.shopping.all();
  if (tab === ALL_STORES_TAB) return all;
  const storeIds = new Set((await repos.stores.all()).map((s) => s.id));
  return filterByStoreTab(all, tab, storeIds);
}

/** Removes the checked items of a tab (all tabs under "Alle"); returns their ids for "Rückgängig". */
export async function removeChecked(tab: ShoppingTab = ALL_STORES_TAB): Promise<string[]> {
  const ids = (await itemsOfTab(tab)).filter((i) => i.checked).map((i) => i.id);
  await repos.shopping.removeMany(ids);
  return ids;
}

/** Empties a tab (the whole list under "Alle"); returns the removed ids for "Rückgängig". */
export async function clearShopping(tab: ShoppingTab = ALL_STORES_TAB): Promise<string[]> {
  const ids = (await itemsOfTab(tab)).map((i) => i.id);
  await repos.shopping.removeMany(ids);
  return ids;
}

/** New values for a shopping row from "Eintrag bearbeiten"; `undefined` removes the field. */
export interface ShoppingRowChanges {
  text: string;
  amount: number | undefined;
  amountMax: number | undefined;
  unit: string | undefined;
  /**
   * Shop of the entry (decision 244). Leave the key out to keep the shop; `undefined` with the key
   * present means "Ohne Laden".
   */
  storeId?: string | undefined;
  /**
   * Ingredient of the entry. Leave the key out to keep it, or to match a new name in the catalog.
   * Used for a product row (decision 253): the entry becomes the product and is not converted again.
   */
  ingredientId?: string;
}

/**
 * Changes one displayed row (decision 242). The first record gets the new values, copied with
 * spread so unknown fields stay. A combined row becomes one record: it also gets all recipe ids,
 * the other records are deleted (tombstones). A new name is matched in the catalog again, by the
 * same rule as typed entries. A combined row never spans shops (decision 244), so the record
 * keeps the shop unless `changes` sets one. Returns the ids of the deleted records.
 */
export async function updateShoppingRow(itemIds: string[], changes: ShoppingRowChanges): Promise<string[]> {
  const items = await repos.shopping.getMany(itemIds);
  const first = items[0];
  if (!first) return [];
  const rest = items.slice(1);
  const text = changes.text.trim();
  const renamed = text !== first.text;
  const ingredientId = changes.ingredientId ?? (renamed ? matchShoppingText(text, await getCatalog()) : first.ingredientId);
  const recipeIds = [...new Set(items.flatMap((i) => i.recipeIds ?? []))];
  const amount = changes.amount;
  const next = {
    ...first,
    text,
    ingredientId,
    amount,
    amountMax: amount !== undefined ? changes.amountMax : undefined,
    unit: changes.unit || undefined,
    ...(recipeIds.length || first.recipeIds ? { recipeIds } : {}),
    ...('storeId' in changes ? { storeId: changes.storeId || undefined } : {}),
  } as ShoppingItem;
  await repos.shopping.put(next);
  const removed = rest.map((i) => i.id);
  await repos.shopping.removeMany(removed);
  return removed;
}

/**
 * Moves all records of a row to a shop (`undefined` = "Ohne Laden") and keeps them as they are.
 * Used when only the shop of a product row changes (decision 253), so its parts stay separate records.
 */
export async function moveShoppingItems(itemIds: string[], storeId: string | undefined): Promise<void> {
  const items = await repos.shopping.getMany(itemIds);
  await repos.shopping.putMany(
    items.filter((i) => (i.storeId ?? undefined) !== storeId).map((i) => ({ ...i, storeId }) as ShoppingItem),
  );
}

/** Undo for removed shopping items (U5). */
export async function restoreShoppingItems(ids: string[]): Promise<void> {
  await repos.shopping.restoreMany(ids);
}

/**
 * Rows for display: combined per ingredient/unit, unchecked first. Parts like lemon juice are shown
 * as pieces of the product with the current catalog (decision 253).
 */
export function useShoppingRows(): ShoppingRow[] | undefined {
  const items = useShoppingItems();
  const catalog = useCatalog();
  return useMemo(() => (items && catalog ? aggregateShopping(items, catalog) : undefined), [items, catalog]);
}

/** What the shopping list needs to know about a recipe: its title and whether it still waits under "Neu importiert". */
export interface RecipeRef {
  title: string;
  inbox: boolean;
}

const EMPTY_REFS = new Map<string, RecipeRef>();

/**
 * recipeId → title and inbox flag, for "Aus: …" captions and the recipes in "Eintrag bearbeiten"
 * (decision 257). Deleted recipes are not in the map.
 */
export function useRecipeRefs(): Map<string, RecipeRef> {
  const map = useLive(async () => new Map((await repos.recipes.all()).map((r) => [r.id, { title: r.title, inbox: !!r.inbox }] as const)), []);
  return map ?? EMPTY_REFS;
}

/**
 * Adds typed text ("200 g Mehl", "Spülmittel"). `ingredientId` is set when the
 * user picked an autocomplete suggestion; otherwise the catalog tries to match.
 * `storeId`: typed in a shop's tab, the entry belongs to that shop (decision 244).
 */
export async function addShoppingFromText(text: string, opts: { ingredientId?: string; storeId?: string } = {}): Promise<boolean> {
  const catalog = await getCatalog();
  // "milch, brot und eier" → three entries; a picked suggestion is always one entry
  const parts = opts.ingredientId ? [text] : splitShoppingInput(text);
  const entries = parts.map((p) => parseShoppingEntry(p, catalog, opts.ingredientId)).filter((e) => !!e);
  if (entries.length === 0) return false;
  await addToShopping(opts.storeId ? entries.map((e) => ({ ...e, storeId: opts.storeId })) : entries);
  return true;
}
