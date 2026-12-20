import type {
  CollectionEntry,
  CookLogEntry,
  Favorite,
  IngredientCustom,
  MealPlanEntry,
  Note,
  PantryItem,
  Rating,
  Recipe,
  RecipeCollection,
  SharedSetting,
  ShoppingItem,
  Store,
} from '@recip/shared';
import { DexieRepository } from './base';

/** One repository per synced collection. UI never touches Dexie directly. */
export const repos = {
  recipes: new DexieRepository<Recipe>('recipes'),
  shopping: new DexieRepository<ShoppingItem>('shopping'),
  favorites: new DexieRepository<Favorite>('favorites'),
  ratings: new DexieRepository<Rating>('ratings'),
  notes: new DexieRepository<Note>('notes'),
  cookLog: new DexieRepository<CookLogEntry>('cookLog'),
  collections: new DexieRepository<RecipeCollection>('collections'),
  collectionEntries: new DexieRepository<CollectionEntry>('collectionEntries'),
  ingredientsCustom: new DexieRepository<IngredientCustom>('ingredientsCustom'),
  settingsShared: new DexieRepository<SharedSetting>('settingsShared'),
  mealPlan: new DexieRepository<MealPlanEntry>('mealPlan'),
  pantry: new DexieRepository<PantryItem>('pantry'),
  stores: new DexieRepository<Store>('stores'),
};

export type Repos = typeof repos;
export { DexieRepository, onLocalChange } from './base';
