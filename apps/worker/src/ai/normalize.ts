import type { ClassificationSuggestion, Diet, ImportedRecipe, Temperature } from '@recip/shared';

const str = (v: unknown, max = 2000): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const s = v.replace(/\s+/g, ' ').trim().slice(0, max);
  return s || undefined;
};
const posInt = (v: unknown, max = 10_000): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? Math.round(v) : undefined;
const strList = (v: unknown, maxItems: number, maxLen = 2000): string[] =>
  Array.isArray(v) ? v.map((x) => str(x, maxLen)).filter((x): x is string => !!x).slice(0, maxItems) : [];

/** Turns model output (already schema-shaped, but untrusted) into an ImportedRecipe. */
export function toImportedRecipe(raw: unknown, extractor = 'ai'): ImportedRecipe | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const title = str(r.title, 200);
  const ingredients = Array.isArray(r.ingredients)
    ? r.ingredients
        .map((i) => {
          const o = (i ?? {}) as Record<string, unknown>;
          const text = str(o.text, 300);
          const group = str(o.group, 100);
          return text ? { text, ...(group ? { group } : {}) } : undefined;
        })
        .filter((i): i is { text: string; group?: string } => !!i)
        .slice(0, 200)
    : [];
  const steps = strList(r.steps, 100, 3000);
  if (!title || (ingredients.length === 0 && steps.length === 0)) return undefined;

  const out: ImportedRecipe = { title, ingredients, steps, extractor };
  const description = str(r.description, 1000);
  if (description) out.description = description;
  if (r.language === 'de' || r.language === 'en') out.language = r.language;
  const servings = posInt(r.servings, 100);
  if (servings) out.servings = servings;
  const servingsText = str(r.servingsText, 100);
  if (servingsText) out.servingsText = servingsText;
  for (const k of ['prepTimeMin', 'cookTimeMin', 'totalTimeMin'] as const) {
    const n = posInt(r[k], 7 * 24 * 60);
    if (n) out[k] = n;
  }
  const cuisineHints = strList(r.cuisineHints, 5, 60);
  if (cuisineHints.length) out.cuisineHints = cuisineHints;
  const keywords = strList(r.keywords, 15, 60);
  if (keywords.length) out.keywords = keywords;
  return out;
}

const DIETS: Diet[] = ['vegan', 'vegetarian', 'pescatarian', 'meat'];
const TEMPS: Temperature[] = ['hot', 'cold'];

export function toClassification(raw: unknown): ClassificationSuggestion {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: ClassificationSuggestion = {};
  if (DIETS.includes(r.diet as Diet)) out.diet = r.diet as Diet;
  if (TEMPS.includes(r.temperature as Temperature)) out.temperature = r.temperature as Temperature;
  const cuisine = str(r.cuisine, 40);
  if (cuisine) out.cuisine = cuisine;
  const mealType = strList(r.mealType, 4, 30);
  if (mealType.length) out.mealType = mealType;
  const tags = strList(r.tags, 10, 40);
  if (tags.length) out.tags = tags;
  return out;
}

/** Validates an ImportedRecipe sent BY THE APP (for fix-import / classify). */
export function recipeFromBody(v: unknown): ImportedRecipe | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const r = v as Record<string, unknown>;
  const ingredients = Array.isArray(r.ingredients)
    ? r.ingredients.map((i) => ({ text: (i as { text?: unknown })?.text, group: (i as { group?: unknown })?.group }))
    : [];
  const out = toImportedRecipe({ ...r, ingredients }, typeof r.extractor === 'string' ? r.extractor.slice(0, 40) : 'unknown');
  if (!out) return undefined;
  for (const k of ['sourceUrl', 'imageUrl'] as const) {
    const u = str(r[k], 2000);
    if (u && /^https?:\/\//i.test(u)) out[k] = u;
  }
  const sourceName = str(r.sourceName, 100);
  if (sourceName) out.sourceName = sourceName;
  const categoryHints = strList(r.categoryHints, 10, 60);
  if (categoryHints.length) out.categoryHints = categoryHints;
  return out;
}
