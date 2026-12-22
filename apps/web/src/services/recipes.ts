import {
  deriveDietInfo,
  draftIssues,
  isExpiredTombstone,
  recipeImageNames,
  TOMBSTONE_TTL_DAYS,
  uuid,
  type CollectionEntry,
  type MealPlanEntry,
  type CookLogEntry,
  type Favorite,
  type Note,
  type Rating,
  type Recipe,
  type RecipeDraft,
  type RecipeView,
} from '@recip/shared';
import { repos } from '../repositories';
import { nowStamp } from '../data/device';
import { getLocal } from '../data/kv';
import { getCatalog } from './catalog';
import { images } from './images';
import { useLive } from './live';

/** Builds the per-recipe derived view data (favourite, ratings, cook log, collections). */
export async function getRecipeViews(opts: { includeInbox?: boolean } = {}): Promise<RecipeView[]> {
  const [recipes, favorites, ratings, cookLog, entries, profileId] = await Promise.all([
    repos.recipes.all(),
    repos.favorites.all(),
    repos.ratings.all(),
    repos.cookLog.all(),
    repos.collectionEntries.all(),
    getLocal('profileId'),
  ]);
  const fav = new Set(favorites.map((f) => f.recipeId));
  const rate = new Map<string, Rating[]>();
  for (const r of ratings) rate.set(r.recipeId, [...(rate.get(r.recipeId) ?? []), r]);
  const cooked = new Map<string, CookLogEntry[]>();
  for (const c of cookLog) cooked.set(c.recipeId, [...(cooked.get(c.recipeId) ?? []), c]);
  const coll = new Map<string, string[]>();
  for (const e of entries) coll.set(e.recipeId, [...(coll.get(e.recipeId) ?? []), e.collectionId]);

  return recipes
    .filter((r) => opts.includeInbox || !r.inbox)
    .map((recipe) => {
      const rs = rate.get(recipe.id) ?? [];
      const cs = cooked.get(recipe.id) ?? [];
      const view: RecipeView = {
        recipe,
        isFavorite: fav.has(recipe.id),
        cookCount: cs.length,
        collectionIds: coll.get(recipe.id) ?? [],
      };
      if (rs.length) view.avgRating = rs.reduce((a, r) => a + r.stars, 0) / rs.length;
      const mine = rs.find((r) => r.profileId === profileId);
      if (mine) view.myRating = mine.stars;
      const last = cs.map((c) => c.cookedAt).sort().at(-1);
      if (last) view.lastCookedAt = last;
      return view;
    });
}

export function useRecipeViews(opts: { includeInbox?: boolean } = {}): RecipeView[] | undefined {
  return useLive(() => getRecipeViews(opts), [opts.includeInbox]);
}

export function useRecipe(id: string | undefined): Recipe | null | undefined {
  return useLive(async () => (id ? ((await repos.recipes.get(id)) ?? null) : null), [id]);
}

export function useRecipeView(id: string | undefined): RecipeView | null | undefined {
  return useLive(async () => {
    if (!id) return null;
    const views = await getRecipeViews({ includeInbox: true });
    return views.find((v) => v.recipe.id === id) ?? null;
  }, [id]);
}

export function useInbox(): Recipe[] | undefined {
  return useLive(async () => (await repos.recipes.all()).filter((r) => r.inbox), []);
}

/** Catalog matches below this score do not count for the diet of a line without catalog id. */
const DIET_MATCH_MIN_SCORE = 0.8;

type Catalog = Awaited<ReturnType<typeof getCatalog>>;

/** Diet + "Ernährung prüfen" flag for a recipe (manual diet wins). Fields are cleared with `undefined`. */
export function dietFields(r: Pick<Recipe, 'ingredients' | 'diet' | 'dietManual'>, catalog: Catalog): Pick<Recipe, 'diet' | 'dietUnsure'> {
  if (r.dietManual) return { diet: r.diet, dietUnsure: undefined };
  const info = dietInfoOf(r.ingredients, catalog);
  return { diet: info.diet, dietUnsure: info.unsure ? true : undefined };
}

/** Derived diet of the ingredients with the names that make it unsure ("Ernährung prüfen"). */
export function dietInfoOf(ingredients: Recipe['ingredients'], catalog: Catalog): ReturnType<typeof deriveDietInfo> {
  return deriveDietInfo(
    ingredients,
    (i) => catalog.get(i),
    (name) => {
      const m = catalog.match(name);
      return m && m.score >= DIET_MATCH_MIN_SCORE ? m.ingredient : undefined;
    },
  );
}

/**
 * Re-derives diet and "Ernährung prüfen" of all recipes (decision 78): at every start
 * (rules or catalog may have changed, also on the other phone) and after catalog edits.
 * Only changed recipes are written. Returns their number.
 */
export async function reclassifyDiets(): Promise<number> {
  const catalog = await getCatalog();
  const changed: Recipe[] = [];
  for (const r of await repos.recipes.all()) {
    const next = dietFields(r, catalog);
    if (next.diet !== r.diet || !!next.dietUnsure !== !!r.dietUnsure) changed.push({ ...r, ...next });
  }
  if (changed.length) await repos.recipes.putMany(changed);
  return changed.length;
}

/** Saves a draft (new or existing). Re-derives diet unless set manually. */
export async function saveRecipe(draft: RecipeDraft & { id?: string }, opts: { inbox?: boolean } = {}): Promise<Recipe> {
  const catalog = await getCatalog();
  const existing = draft.id ? await repos.recipes.get(draft.id) : undefined;
  const issues = draftIssues(draft);
  const rec = {
    ...existing,
    ...draft,
    id: draft.id ?? uuid(),
    ...dietFields(draft, catalog),
    createdAt: existing?.createdAt ?? nowStamp(),
  } as Recipe;
  // NOTE: the repository merges with the stored record, so fields must be
  // cleared with an explicit `undefined` (deleting the key would keep the old value).
  if (opts.inbox !== undefined) rec.inbox = opts.inbox;
  if (!rec.inbox) rec.inbox = undefined;
  rec.issues = issues.length ? issues : undefined;
  return repos.recipes.put(rec);
}

/** Saves many drafts in one transaction (bulk import, demo data). */
export async function saveRecipes(drafts: RecipeDraft[]): Promise<Recipe[]> {
  const catalog = await getCatalog();
  const createdAt = nowStamp();
  return repos.recipes.putMany(
    drafts.map((draft) => {
      const issues = draftIssues(draft);
      return {
        ...draft,
        id: draft.id ?? uuid(),
        ...dietFields(draft, catalog),
        createdAt,
        issues: issues.length ? issues : undefined,
      } as Recipe;
    }),
  );
}

/**
 * Deletes a recipe with its favourite, ratings, notes, collection entries and meal plan entries.
 * Everything stays restorable for 30 days ("Zuletzt gelöscht", decision 69): the
 * related tombstones are marked with `deletedWith` so a restore brings them back too.
 * Images are kept until the recipe is deleted for good.
 */
export async function deleteRecipe(id: string): Promise<void> {
  await repos.recipes.remove(id);
  const mark = { deletedWith: id };
  const [fav, ratings, notes, entries, planned] = await Promise.all([
    repos.favorites.get(id),
    repos.ratings.where('recipeId', id),
    repos.notes.where('recipeId', id),
    repos.collectionEntries.where('recipeId', id),
    repos.mealPlan.where('recipeId', id),
  ]);
  if (fav) await repos.favorites.removeMany([id], mark as Partial<Favorite>);
  await repos.ratings.removeMany(
    ratings.map((r) => r.id),
    mark as Partial<Rating>,
  );
  await repos.notes.removeMany(
    notes.map((n) => n.id),
    mark as Partial<Note>,
  );
  await repos.collectionEntries.removeMany(
    entries.map((e) => e.id),
    mark as Partial<CollectionEntry>,
  );
  await repos.mealPlan.removeMany(
    planned.map((e) => e.id),
    mark as Partial<MealPlanEntry>,
  );
}

/** Deletes several recipes (multi-select on the start page). Each one can be restored on its own. */
export async function deleteRecipes(ids: readonly string[]): Promise<void> {
  for (const id of ids) await deleteRecipe(id);
}

type Related = { id: string; deletedWith?: string };
const relatedIds = (records: Related[], recipeId: string) => records.filter((r) => r.deletedWith === recipeId).map((r) => r.id);

/** Brings a deleted recipe back, together with what was deleted with it. */
export async function restoreRecipe(id: string): Promise<void> {
  const unmark = { deletedWith: undefined };
  await repos.recipes.restoreMany([id], { purged: undefined } as Partial<Recipe>);
  const [favs, ratings, notes, entries, planned] = await Promise.all([
    repos.favorites.deleted(),
    repos.ratings.deleted(),
    repos.notes.deleted(),
    repos.collectionEntries.deleted(),
    repos.mealPlan.deleted(),
  ]);
  await repos.favorites.restoreMany(relatedIds(favs as Related[], id), unmark as Partial<Favorite>);
  await repos.ratings.restoreMany(relatedIds(ratings as Related[], id), unmark as Partial<Rating>);
  await repos.notes.restoreMany(relatedIds(notes as Related[], id), unmark as Partial<Note>);
  await repos.collectionEntries.restoreMany(relatedIds(entries as Related[], id), unmark as Partial<CollectionEntry>);
  await repos.mealPlan.restoreMany(relatedIds(planned as Related[], id), unmark as Partial<MealPlanEntry>);
}

/** Undo for `deleteRecipes`. */
export async function restoreRecipes(ids: readonly string[]): Promise<void> {
  for (const id of ids) await restoreRecipe(id);
}

/** A recipe in "Zuletzt gelöscht". */
export interface DeletedRecipe {
  recipe: Recipe;
  /** When it will be gone for good (the sync drops tombstones after 30 days). */
  expiresAt: Date;
}

/** Deleted recipes that can still be restored, newest first. */
export async function getDeletedRecipes(now: Date = new Date()): Promise<DeletedRecipe[]> {
  const tombstones = await repos.recipes.deleted();
  return tombstones
    .filter((r) => !(r as Recipe & { purged?: boolean }).purged && !isExpiredTombstone(r, now) && !!r.title)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .map((recipe) => ({ recipe, expiresAt: new Date(Date.parse(recipe.updatedAt) + TOMBSTONE_TTL_DAYS * 86_400_000) }));
}

export function useDeletedRecipes(): DeletedRecipe[] | undefined {
  return useLive(() => getDeletedRecipes(), []);
}

/**
 * Removes a deleted recipe from "Zuletzt gelöscht" for good and discards its
 * images. The tombstone itself stays until the sync purges it.
 */
export async function purgeRecipe(id: string): Promise<void> {
  const r = await repos.recipes.getRaw(id);
  if (!r?.deleted) return;
  await repos.recipes.patchDeleted(id, { purged: true } as Partial<Recipe>);
  await images().discardImages(recipeImageNames(r));
}

/** Deleted recipes whose 30 days are (almost) over lose their images before the record vanishes. Run at start-up. */
export async function expireDeletedRecipes(now: Date = new Date()): Promise<number> {
  const soon = new Date(now.getTime() + 86_400_000);
  let n = 0;
  for (const r of await repos.recipes.deleted()) {
    if ((r as Recipe & { purged?: boolean }).purged || !isExpiredTombstone(r, soon)) continue;
    await purgeRecipe(r.id);
    n++;
  }
  return n;
}

export async function setFavorite(recipeId: string, favorite: boolean): Promise<void> {
  if (favorite) await repos.favorites.put({ id: recipeId, recipeId } as Favorite);
  else await repos.favorites.remove(recipeId);
}

export async function rateRecipe(recipeId: string, stars: number): Promise<void> {
  const profileId = (await getLocal('profileId')) ?? 'default';
  const id = `${recipeId}:${profileId}`;
  if (stars <= 0) await repos.ratings.remove(id);
  else await repos.ratings.put({ id, recipeId, profileId, stars } as Rating);
}

export function useRatings(recipeId: string): Rating[] | undefined {
  return useLive(() => repos.ratings.where('recipeId', recipeId), [recipeId]);
}

export async function addNote(recipeId: string, text: string): Promise<void> {
  const profileId = await getLocal('profileId');
  await repos.notes.put({ id: uuid(), recipeId, text: text.trim(), createdAt: nowStamp(), ...(profileId ? { profileId } : {}) } as Note);
}

export function useNotes(recipeId: string): Note[] | undefined {
  return useLive(async () => (await repos.notes.where('recipeId', recipeId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [recipeId]);
}

export async function deleteNote(id: string): Promise<void> {
  await repos.notes.remove(id);
}

/** Undo for a deleted note (U5). */
export async function restoreNote(id: string): Promise<void> {
  await repos.notes.restoreMany([id]);
}

export async function markCooked(recipeId: string, opts: { servings?: number; at?: string } = {}): Promise<void> {
  const profileId = await getLocal('profileId');
  await repos.cookLog.put({
    id: uuid(),
    recipeId,
    cookedAt: opts.at ?? new Date().toISOString(),
    ...(profileId ? { profileId } : {}),
    ...(opts.servings ? { servings: opts.servings } : {}),
  } as CookLogEntry);
}

/** Removes a "gekocht" entry (e.g. one created by a double tap, U6). */
export async function deleteCookLogEntry(id: string): Promise<void> {
  await repos.cookLog.remove(id);
}

export async function restoreCookLogEntry(id: string): Promise<void> {
  await repos.cookLog.restoreMany([id]);
}

export function useCookLog(recipeId: string): CookLogEntry[] | undefined {
  return useLive(async () => (await repos.cookLog.where('recipeId', recipeId)).sort((a, b) => b.cookedAt.localeCompare(a.cookedAt)), [recipeId]);
}
