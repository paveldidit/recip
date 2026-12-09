import { useMemo } from 'react';
import { IngredientCatalog, germanIngredientName, type Ingredient, type IngredientCustom, type Language, type RecipeIngredient } from '@recip/shared';
import baseIngredients from '@recip/shared/data/ingredients.base.json';
import { repos } from '../repositories';
import { useLive } from './live';
import { nowStamp } from '../data/device';
import { useLocalSetting } from './settings';

const base = baseIngredients as Ingredient[];
let cached: { key: string; catalog: IngredientCatalog } | undefined;

function build(custom: IngredientCustom[]): IngredientCatalog {
  const key = custom.map((c) => `${c.id}@${c.updatedAt}`).join('|');
  if (cached?.key !== key) cached = { key, catalog: new IngredientCatalog(base, custom) };
  return cached.catalog;
}

/** Effective catalog (base + synced custom additions). */
export async function getCatalog(): Promise<IngredientCatalog> {
  return build(await repos.ingredientsCustom.all());
}

export function useCatalog(): IngredientCatalog | undefined {
  return useLive(() => getCatalog(), []);
}

export function baseCatalogSize(): number {
  return base.length;
}

/** Learns a synonym: "this text means that ingredient". */
export async function learnSynonym(ingredientId: string, text: string): Promise<void> {
  const prev = await repos.ingredientsCustom.get(ingredientId);
  const add = new Set([...(prev?.addSynonyms ?? []), text.trim().toLowerCase()]);
  await repos.ingredientsCustom.put({ ...(prev ?? {}), id: ingredientId, addSynonyms: [...add] } as IngredientCustom);
}

/** Creates a new custom ingredient and returns its id. */
export async function createIngredient(input: Pick<Ingredient, 'name' | 'category' | 'diet' | 'isStaple'> & { synonyms?: string[] }): Promise<string> {
  const slug = input.name
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const catalog = await getCatalog();
  const id = catalog.get(slug) ? `${slug}-${nowStamp().slice(-6, -1)}` : slug || `custom-${Date.now()}`;
  await repos.ingredientsCustom.put({
    id,
    name: input.name,
    synonyms: input.synonyms ?? [],
    category: input.category,
    diet: input.diet,
    isStaple: input.isStaple,
  } as IngredientCustom);
  return id;
}

export async function updateIngredient(id: string, changes: Partial<IngredientCustom>): Promise<void> {
  const prev = await repos.ingredientsCustom.get(id);
  await repos.ingredientsCustom.put({ ...(prev ?? {}), ...changes, id } as IngredientCustom);
}

export type IngredientNamer = (ing: RecipeIngredient) => string | undefined;

/**
 * German names for the ingredients of a non-German recipe (setting "Zutaten auf Deutsch",
 * on by default). `undefined` = show the names as written.
 */
export function useIngredientNamer(language: Language | undefined): IngredientNamer | undefined {
  const catalog = useCatalog();
  const enabled = useLocalSetting('germanIngredients');
  return useMemo(
    () => (catalog && enabled !== false && language && language !== 'de' ? (ing: RecipeIngredient) => germanIngredientName(ing, catalog) : undefined),
    [catalog, enabled, language],
  );
}
