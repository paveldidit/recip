import type { ClassifierContext } from '../../contracts/classifier';
import type { Classifier } from '../../contracts/classifier';
import type { ImportedRecipe } from '../../models/imported-recipe';
import type { Recipe, RecipeIngredient } from '../../models/recipe';
import type { IngredientCatalog } from '../ingredients/catalog';
import { parseIngredientLine } from '../ingredients/parser';
import { toMetric } from '../ingredients/units';
import { convertImperialInText } from '../text/imperial';
import { runClassifiers } from '../classify/run';
import { defaultClassifiers } from '../classify/rules';
import { normalizeTags } from '../tags/normalize';

/** Parses + metric-converts + matches one ingredient line. */
export function buildIngredient(
  line: string,
  catalog: IngredientCatalog,
  opts: { group?: string; language?: 'de' | 'en' } = {},
): RecipeIngredient {
  const p = parseIngredientLine(line, opts.language ? { language: opts.language } : {});
  const match = p.name ? catalog.match(p.name) : undefined;
  const metric = toMetric(
    { amount: p.amount, amountMax: p.amountMax, unit: p.unit },
    match?.ingredient.densityGPerMl !== undefined ? { densityGPerMl: match.ingredient.densityGPerMl } : {},
  );
  const ing: RecipeIngredient = { raw: p.raw };
  if (p.name) ing.name = p.name;
  if (match) ing.ingredientId = match.ingredient.id;
  if (metric.amount !== undefined) ing.amount = metric.amount;
  if (metric.amountMax !== undefined) ing.amountMax = metric.amountMax;
  if (metric.unit) ing.unit = metric.unit;
  if (p.note) ing.note = p.note;
  if (opts.group) ing.group = opts.group;
  if (p.optional) ing.optional = true;
  return ing;
}

/**
 * Splits amount-less lines like "Salz und Pfeffer" / "salt & pepper" into one
 * line per ingredient when every part is a known catalog ingredient.
 */
export function splitCombinedLine(line: string, catalog: IngredientCatalog): string[] {
  if (/\d/.test(line)) return [line];
  const core = line.replace(/\(.*?\)/g, ' ').replace(/,.*$/, '').trim();
  const parts = core.split(/\s+(?:und|and|oder|or|&)\s+|\s*&\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return [line];
  const allKnown = parts.every((p) => catalog.match(p)?.score === 1);
  return allKnown ? parts : [line];
}

/** Guesses the language from common words. */
export function detectLanguage(texts: string[]): 'de' | 'en' {
  const t = ` ${texts.join(' ').toLowerCase()} `;
  const de = (t.match(/\b(und|mit|die|der|das|in|den|bis|etwas|minuten|zugeben|dazugeben|schneiden|esslöffel|teelöffel)\b/g) ?? []).length;
  const en = (t.match(/\b(and|with|the|into|until|minutes|add|cut|tablespoons?|teaspoons?|cups?)\b/g) ?? []).length;
  return en > de ? 'en' : 'de';
}

/** Recipe without sync metadata – what the review form edits. */
export type RecipeDraft = Omit<Recipe, 'id' | 'updatedAt' | 'updatedBy' | 'createdAt'> & { id?: string };

export interface PipelineContext {
  catalog: IngredientCatalog;
  cuisineIds: string[];
  classifiers?: readonly Classifier[];
}

/**
 * The shared import pipeline: parser → ingredient matching → metric conversion
 * → classification. Image handling + review happen in the client afterwards.
 */
export function draftFromImported(imported: ImportedRecipe, ctx: PipelineContext): RecipeDraft {
  const language =
    imported.language ?? detectLanguage([imported.title, ...imported.ingredients.map((i) => i.text), ...imported.steps]);
  const ingredients = imported.ingredients
    .filter((l) => l.text.trim())
    .flatMap((l) => splitCombinedLine(l.text, ctx.catalog).map((text) => ({ ...l, text })))
    .map((l) => buildIngredient(l.text, ctx.catalog, { language, ...(l.group ? { group: l.group } : {}) }));
  const groups = [...new Set(ingredients.map((i) => i.group).filter((g): g is string => !!g))];
  const steps = imported.steps.map((s) => (language === 'en' ? convertImperialInText(s) : s)).filter((s) => s.trim());
  const tags = normalizeTags(imported.keywords ?? []).slice(0, 12);
  const classifierCtx: ClassifierContext = {
    ingredient: (id) => ctx.catalog.get(id),
    cuisineIds: ctx.cuisineIds,
  };
  const suggestion = runClassifiers(
    ctx.classifiers ?? defaultClassifiers,
    {
      title: imported.title,
      ...(imported.description ? { description: imported.description } : {}),
      ingredients,
      steps,
      tags,
      ...(imported.cuisineHints ? { cuisineHints: imported.cuisineHints } : {}),
      ...(imported.categoryHints ? { categoryHints: imported.categoryHints } : {}),
      language,
    },
    classifierCtx,
  );
  const draft: RecipeDraft = {
    title: imported.title.trim(),
    language,
    servings: imported.servings && imported.servings > 0 ? imported.servings : 2,
    ingredients,
    steps,
    diet: suggestion.diet ?? 'vegan',
    temperature: suggestion.temperature ?? 'hot',
    tags,
  };
  if (groups.length) draft.ingredientGroups = groups;
  if (imported.description) draft.description = imported.description;
  if (imported.sourceUrl) draft.sourceUrl = imported.sourceUrl;
  if (imported.sourceName) draft.sourceName = imported.sourceName;
  if (imported.prepTimeMin) draft.prepTimeMin = imported.prepTimeMin;
  const total = imported.totalTimeMin ?? ((imported.prepTimeMin ?? 0) + (imported.cookTimeMin ?? 0) || undefined);
  if (total) draft.totalTimeMin = total;
  if (suggestion.cuisine) draft.cuisine = suggestion.cuisine;
  if (suggestion.mealType?.length) draft.mealType = suggestion.mealType;
  const issues = draftIssues(draft);
  if (issues.length) draft.issues = issues;
  return draft;
}

/** Things the user should check in the review form / inbox. */
export function draftIssues(draft: Pick<RecipeDraft, 'ingredients' | 'steps' | 'title'>): string[] {
  const issues: string[] = [];
  if (!draft.title.trim()) issues.push('missing-title');
  if (draft.ingredients.length === 0) issues.push('no-ingredients');
  if (draft.steps.length === 0) issues.push('no-steps');
  if (draft.ingredients.some((i) => !i.ingredientId && !i.optional)) issues.push('unmatched-ingredients');
  return issues;
}
