import { Registry, type CollectionDescriptor } from '@recip/shared';

/**
 * Registry of all SYNCED collections. One entry = one Dexie table + one file
 * `data/<id>.json` in the private data repo. The sync engine is generic.
 *
 * Adding a collection: add an entry here and bump DB_VERSION below.
 * See docs/extending/new-collection.md.
 */
export const collections = new Registry<CollectionDescriptor>('collections').registerAll([
  { id: 'shopping', path: 'data/shopping.json', schemaVersion: 1, indexes: 'updatedAt,checked', order: 10 },
  { id: 'recipes', path: 'data/recipes.json', schemaVersion: 1, indexes: 'updatedAt,title,inbox', order: 20 },
  { id: 'favorites', path: 'data/favorites.json', schemaVersion: 1, indexes: 'recipeId', order: 30 },
  { id: 'ratings', path: 'data/ratings.json', schemaVersion: 1, indexes: 'recipeId,profileId', order: 30 },
  { id: 'notes', path: 'data/notes.json', schemaVersion: 1, indexes: 'recipeId', order: 30 },
  { id: 'cookLog', path: 'data/cookLog.json', schemaVersion: 1, indexes: 'recipeId,cookedAt', order: 30 },
  { id: 'collections', path: 'data/collections.json', schemaVersion: 1, indexes: 'name', order: 30 },
  { id: 'collectionEntries', path: 'data/collectionEntries.json', schemaVersion: 1, indexes: 'collectionId,recipeId', order: 30 },
  { id: 'ingredientsCustom', path: 'data/ingredientsCustom.json', schemaVersion: 1, order: 40 },
  { id: 'settingsShared', path: 'data/settingsShared.json', schemaVersion: 1, indexes: 'type', order: 40 },
  // Shops for the tabs of the shopping list (decision 244), one record per shop.
  { id: 'stores', path: 'data/stores.json', schemaVersion: 1, indexes: 'order', order: 10 },
  // Planned (no UI yet) – registered so data is already synced/preserved:
  { id: 'mealPlan', path: 'data/mealPlan.json', schemaVersion: 1, indexes: 'date,recipeId', order: 50 },
  { id: 'pantry', path: 'data/pantry.json', schemaVersion: 1, indexes: 'ingredientId', order: 50 },
]);

/**
 * Increase whenever a collection or a local table (data/db.ts) is added or its indexes change.
 * 2: local table `profileImages`.
 * 3: local table `importDrafts`.
 * 4: synced collection `stores` (decision 244).
 */
export const DB_VERSION = 4;

export type CollectionId =
  | 'shopping'
  | 'recipes'
  | 'favorites'
  | 'ratings'
  | 'notes'
  | 'cookLog'
  | 'collections'
  | 'collectionEntries'
  | 'ingredientsCustom'
  | 'settingsShared'
  | 'mealPlan'
  | 'pantry'
  | 'stores';
