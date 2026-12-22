import { reorderStores, sortStores, uuid, type ShoppingItem, type Store } from '@recip/shared';
import { repos } from '../repositories';
import { useLive } from './live';

/**
 * Shops for the tabs of the shopping list (decision 244). One synced record per shop; entries
 * point to a shop with `storeId`. There is no remembered link ingredient → shop: the shop of an
 * entry is chosen each time.
 */

/** Shops in the order of the sheet "Läden" (the tabs are sorted by open entries, decision 278). */
export async function getStores(): Promise<Store[]> {
  return sortStores(await repos.stores.all());
}

export function useStores(): Store[] | undefined {
  return useLive(() => getStores(), []);
}

/** Adds a shop at the end; returns it, or undefined for an empty name. */
export async function addStore(name: string): Promise<Store | undefined> {
  const n = name.replace(/\s+/g, ' ').trim();
  if (!n) return undefined;
  const list = await getStores();
  const order = list.reduce((m, s) => Math.max(m, s.order + 1), 0);
  return repos.stores.put({ id: uuid(), name: n, order } as Store);
}

/** Renames a shop (copied with spread, unknown fields stay). Empty names are ignored. */
export async function renameStore(id: string, name: string): Promise<void> {
  const n = name.replace(/\s+/g, ' ').trim();
  const prev = await repos.stores.get(id);
  if (!n || !prev || prev.name === n) return;
  await repos.stores.put({ ...prev, name: n });
}

/** Moves a shop one place up (-1) or down (+1) in the sheet "Läden". Writes only the shops whose position changes. */
export async function moveStore(id: string, delta: -1 | 1): Promise<void> {
  const list = await getStores();
  const from = list.findIndex((s) => s.id === id);
  if (from < 0) return;
  const changes = reorderStores(list, from, from + delta);
  const byId = new Map(list.map((s) => [s.id, s]));
  await repos.stores.putMany(changes.map((c) => ({ ...byId.get(c.id)!, order: c.order })));
}

/** What `deleteStore` changed, for "Rückgängig". */
export interface DeletedStore {
  storeId: string;
  itemIds: string[];
}

/**
 * Deletes a shop (tombstone). Its entries go to "Ohne Laden": `storeId` is removed through the
 * repository, so the change is stamped and synced like any edit. Checked entries too, so
 * "Erledigt" stays consistent.
 */
export async function deleteStore(id: string): Promise<DeletedStore> {
  const items = (await repos.shopping.all()).filter((i) => i.storeId === id);
  await repos.shopping.putMany(items.map((i) => ({ ...i, storeId: undefined }) as ShoppingItem));
  await repos.stores.removeMany([id]);
  return { storeId: id, itemIds: items.map((i) => i.id) };
}

/** Undo for `deleteStore`: the shop comes back and its entries return to it (unless moved since). */
export async function restoreStore(d: DeletedStore): Promise<void> {
  await repos.stores.restoreMany([d.storeId]);
  const items = (await repos.shopping.getMany(d.itemIds)).filter((i) => !i.storeId);
  await repos.shopping.putMany(items.map((i) => ({ ...i, storeId: d.storeId })));
}
