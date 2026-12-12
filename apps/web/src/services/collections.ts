import type { CollectionEntry, RecipeCollection } from '@recip/shared';
import { uuid } from '@recip/shared';
import { repos } from '../repositories';
import { nowStamp } from '../data/device';
import { useLive } from './live';

/**
 * Colour choices for collections: ids map to design-token CSS variables
 * (no hex values here – everything comes from brand.ts via the --recip-* variables).
 */
export const collectionColors: { id: string; cssVar: string }[] = [
  { id: 'sage', cssVar: '--recip-accent-soft' },
  { id: 'sand', cssVar: '--recip-highlight' },
  { id: 'stone', cssVar: '--recip-placeholder-1' },
  { id: 'moss', cssVar: '--recip-placeholder-2' },
  { id: 'cream', cssVar: '--recip-placeholder-3' },
];

/** CSS `background` value for a stored collection colour id. */
export function collectionBackground(color: string | undefined): string {
  const c = collectionColors.find((x) => x.id === color) ?? collectionColors[0]!;
  return `var(${c.cssVar})`;
}

export const entryId = (collectionId: string, recipeId: string) => `${collectionId}:${recipeId}`;

export async function getCollections(): Promise<RecipeCollection[]> {
  return (await repos.collections.all()).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function useCollections(): RecipeCollection[] | undefined {
  return useLive(() => getCollections(), []);
}

export function useCollection(id: string | undefined): RecipeCollection | null | undefined {
  return useLive(async () => (id ? ((await repos.collections.get(id)) ?? null) : null), [id]);
}

export function useCollectionEntries(): CollectionEntry[] | undefined {
  return useLive(() => repos.collectionEntries.all(), []);
}

export async function createCollection(input: { name: string; emoji?: string; color?: string }): Promise<RecipeCollection> {
  const emoji = input.emoji?.trim();
  return repos.collections.put({
    id: uuid(),
    name: input.name.trim(),
    ...(emoji ? { emoji } : {}),
    ...(input.color ? { color: input.color } : {}),
    createdAt: nowStamp(),
  });
}

/** Renames / restyles a collection. Empty emoji removes it. */
export async function updateCollection(id: string, changes: { name?: string; emoji?: string; color?: string }): Promise<void> {
  const prev = await repos.collections.get(id);
  if (!prev) return;
  const next: RecipeCollection = { ...prev };
  if (changes.name !== undefined) next.name = changes.name.trim();
  if (changes.emoji !== undefined) {
    if (changes.emoji.trim()) next.emoji = changes.emoji.trim();
    else delete next.emoji;
  }
  if (changes.color !== undefined) next.color = changes.color;
  await repos.collections.put(next);
}

/** Deletes the collection and its assignments (recipes stay). */
export async function deleteCollection(id: string): Promise<string[]> {
  const entries = (await repos.collectionEntries.where('collectionId', id)).filter((e) => !e.deleted);
  await repos.collectionEntries.removeMany(entries.map((e) => e.id));
  await repos.collections.remove(id);
  return entries.map((e) => e.id);
}

/** Undo of `deleteCollection` (U42): brings back the collection and the given assignments. */
export async function restoreCollection(id: string, entryIds: string[]): Promise<void> {
  await repos.collections.restoreMany([id]);
  await repos.collectionEntries.restoreMany(entryIds);
}

export async function addToCollection(collectionId: string, recipeIds: string[]): Promise<void> {
  await repos.collectionEntries.putMany(
    [...new Set(recipeIds)].map((recipeId) => ({ id: entryId(collectionId, recipeId), collectionId, recipeId })),
  );
}

export async function removeFromCollection(collectionId: string, recipeId: string): Promise<void> {
  await repos.collectionEntries.remove(entryId(collectionId, recipeId));
}

/** Sets exactly the given collections for one recipe (adds missing, removes the rest). */
export async function setRecipeCollections(recipeId: string, collectionIds: string[]): Promise<void> {
  const current = await repos.collectionEntries.where('recipeId', recipeId);
  const want = new Set(collectionIds);
  const have = new Set(current.map((e) => e.collectionId));
  const toAdd = [...want].filter((id) => !have.has(id));
  const toRemove = current.filter((e) => !want.has(e.collectionId)).map((e) => e.id);
  if (toAdd.length) await repos.collectionEntries.putMany(toAdd.map((collectionId) => ({ id: entryId(collectionId, recipeId), collectionId, recipeId })));
  if (toRemove.length) await repos.collectionEntries.removeMany(toRemove);
}

/** Collection ids that contain the recipe. */
export function useRecipeCollectionIds(recipeId: string | undefined): string[] | undefined {
  return useLive(
    async () => (recipeId ? (await repos.collectionEntries.where('recipeId', recipeId)).map((e) => e.collectionId) : []),
    [recipeId],
  );
}

/** Recipe ids per collection (for counts / cover images). */
export async function getCollectionRecipeIds(): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  for (const e of await repos.collectionEntries.all()) map.set(e.collectionId, [...(map.get(e.collectionId) ?? []), e.recipeId]);
  return map;
}

export function useCollectionRecipeIds(): Map<string, string[]> | undefined {
  return useLive(() => getCollectionRecipeIds(), []);
}

/**
 * The symbol of a collection is exactly one emoji (decision 110). Returns it trimmed,
 * '' for empty input and undefined for anything else ("Tanne", two emoji).
 */
export function parseCollectionEmoji(text: string | undefined): string | undefined {
  const v = (text ?? '').trim();
  if (!v) return '';
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(v)];
  if (graphemes.length !== 1) return undefined;
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(v) ? v : undefined;
}

/** For display: older collections may hold any text – show it only if it is one emoji. */
export const collectionEmoji = (text: string | undefined): string => parseCollectionEmoji(text) ?? '';
