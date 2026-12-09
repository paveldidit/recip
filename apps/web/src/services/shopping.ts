import { useMemo } from 'react';
import { aggregateShopping, parseShoppingEntry, uuid, type ShoppingItem, type ShoppingRow } from '@recip/shared';
import { repos } from '../repositories';
import { nowStamp } from '../data/device';
import { getCatalog } from './catalog';
import { useLive } from './live';

export interface NewShoppingEntry {
  text: string;
  ingredientId?: string;
  amount?: number;
  unit?: string;
  recipeId?: string;
}

/**
 * Adds entries to the shared shopping list – one record per entry (merge-safe).
 * Frozen contract: used by recipe detail, leftovers and the shopping page.
 */
export async function addToShopping(entries: NewShoppingEntry[]): Promise<void> {
  const createdAt = nowStamp();
  await repos.shopping.putMany(
    entries.map(
      (e) =>
        ({
          id: uuid(),
          text: e.text,
          checked: false,
          createdAt,
          ...(e.ingredientId ? { ingredientId: e.ingredientId } : {}),
          ...(e.amount !== undefined ? { amount: e.amount } : {}),
          ...(e.unit ? { unit: e.unit } : {}),
          ...(e.recipeId ? { recipeIds: [e.recipeId] } : {}),
        }) as ShoppingItem,
    ),
  );
}

export function useShoppingItems(): ShoppingItem[] | undefined {
  return useLive(() => repos.shopping.all(), []);
}

/** Sets `checked` on all given records (a combined row may have several). */
export async function setChecked(ids: string[], checked: boolean): Promise<void> {
  const items = (await Promise.all(ids.map((id) => repos.shopping.get(id)))).filter((i): i is ShoppingItem => !!i);
  await repos.shopping.putMany(items.filter((i) => i.checked !== checked).map((i) => ({ ...i, checked })));
}

export async function removeShoppingItems(ids: string[]): Promise<void> {
  await repos.shopping.removeMany(ids);
}

export async function removeChecked(): Promise<void> {
  const all = await repos.shopping.all();
  await repos.shopping.removeMany(all.filter((i) => i.checked).map((i) => i.id));
}

export async function clearShopping(): Promise<void> {
  const all = await repos.shopping.all();
  await repos.shopping.removeMany(all.map((i) => i.id));
}

/** Rows for display: combined per ingredient/unit, unchecked first. */
export function useShoppingRows(): ShoppingRow[] | undefined {
  const items = useShoppingItems();
  return useMemo(() => (items ? aggregateShopping(items) : undefined), [items]);
}

const EMPTY_TITLES = new Map<string, string>();

/** recipeId → title, for "from recipe …" captions. */
export function useRecipeTitles(): Map<string, string> {
  const map = useLive(async () => new Map((await repos.recipes.all()).map((r) => [r.id, r.title] as const)), []);
  return map ?? EMPTY_TITLES;
}

/**
 * Adds typed text ("200 g Mehl", "Spülmittel"). `ingredientId` is set when the
 * user picked an autocomplete suggestion; otherwise the catalog tries to match.
 */
export async function addShoppingFromText(text: string, opts: { ingredientId?: string } = {}): Promise<boolean> {
  const entry = parseShoppingEntry(text, await getCatalog(), opts.ingredientId);
  if (!entry) return false;
  await addToShopping([entry]);
  return true;
}
