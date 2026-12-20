/**
 * Pure mapping between a stored recipe and the editor form (RecipeEditPage), decision 208.
 * No React, no storage: the page holds the state and calls these functions.
 */
import { moveStepImages, resolveStepImages, withStepKeys, type Diet, type ImportedRecipe, type Recipe, type RecipeDraft, type RecipeIngredient, type StepImage } from '@recip/shared';
import { t } from '../../../i18n';
import type { RecipeImageFields } from '../../../services/images';
import { importedToText, ingredientsToText, isValidUrl, parseMinutesText, parseServingsText, parseSteps, parseTags, textToImportedLines } from './recipe-text';

export interface FormState {
  title: string;
  description: string;
  servings: string;
  prepTime: string;
  totalTime: string;
  ingredientsText: string;
  stepsText: string;
  dietManual: boolean;
  diet: Diet;
  cuisine: string;
  temperature: 'hot' | 'cold';
  mealType: string[];
  tagsText: string;
  sourceName: string;
  sourceUrl: string;
  language: 'de' | 'en';
}

export function initialForm(r: Recipe | null): FormState {
  return {
    title: r?.title ?? '',
    description: r?.description ?? '',
    servings: String(r?.servings ?? 2),
    prepTime: r?.prepTimeMin !== undefined ? String(r.prepTimeMin) : '',
    totalTime: r?.totalTimeMin !== undefined ? String(r.totalTimeMin) : '',
    ingredientsText: r ? ingredientsToText(r.ingredients) : '',
    stepsText: r ? r.steps.join('\n\n') : '',
    dietManual: !!r?.dietManual,
    diet: r?.diet ?? 'vegan',
    cuisine: r?.cuisine ?? '',
    temperature: r?.temperature ?? 'hot',
    mealType: r?.mealType ?? [],
    tagsText: r ? r.tags.join(', ') : '',
    sourceName: r?.sourceName ?? '',
    sourceUrl: r?.sourceUrl ?? '',
    language: r?.language ?? 'de',
  };
}

const parseMinutes = parseMinutesText;

/** Step photos while editing: `list` points into `steps` (the steps they were last aligned to). */
export interface StepPhotoState {
  steps: string[];
  list: StepImage[];
  /** Photos whose step was deleted or rewritten; dropped on save unless assigned again. */
  orphans: StepImage[];
}

export function initialStepPhotos(r: Recipe | null): StepPhotoState {
  if (!r) return { steps: [], list: [], orphans: [] };
  const list = resolveStepImages(r.steps, r.stepImages).flatMap((p, i) => (p ? [{ ...p, step: i }] : []));
  const used = new Set(list.map((p) => p.image));
  const orphans = (r.stepImages ?? []).filter((p) => p.image && p.imageThumb && !used.has(p.image));
  return { steps: r.steps, list, orphans };
}

const sameSteps = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Steps for the steps text. While the text is exactly what the editor showed for the stored recipe,
 * the stored steps are kept as they are; only a changed text is parsed again (decision 238).
 */
export function stepsFromText(stepsText: string, existing: Recipe | null): string[] {
  if (existing && stepsText === initialForm(existing).stepsText) return existing.steps;
  return parseSteps(stepsText);
}

/** Steps changed in the text field: photos move along with their steps (decision 140). */
export function realignStepPhotos(cur: StepPhotoState, stepsText: string, existing: Recipe | null = null): StepPhotoState {
  const next = stepsFromText(stepsText, existing);
  if (sameSteps(cur.steps, next)) return cur;
  const { kept, orphaned } = moveStepImages(cur.list, cur.steps, next);
  return { steps: next, list: kept, orphans: [...cur.orphans, ...orphaned] };
}

/** Input for "Mit KI aufräumen" built from the current form. */
export function fixImportInput(form: FormState, existing: Recipe | null): ImportedRecipe {
  return {
    title: form.title.trim() || '?',
    language: form.language,
    ingredients: textToImportedLines(form.ingredientsText),
    steps: stepsFromText(form.stepsText, existing),
    extractor: existing?.sourceUrl ? 'url' : 'ocr',
    ...(form.description.trim() ? { description: form.description.trim() } : {}),
    ...((parseServingsText(form.servings) ?? 0) > 0 ? { servings: parseServingsText(form.servings)! } : {}),
    ...(parseMinutes(form.prepTime) ? { prepTimeMin: parseMinutes(form.prepTime)! } : {}),
    ...(parseMinutes(form.totalTime) ? { totalTimeMin: parseMinutes(form.totalTime)! } : {}),
  };
}

/** Form after "Mit KI aufräumen": fields the answer leaves out keep their value. */
export function applyFixedImport(f: FormState, fixed: ImportedRecipe): FormState {
  const text = importedToText(fixed);
  return {
    ...f,
    title: fixed.title,
    description: fixed.description ?? f.description,
    servings: fixed.servings ? String(fixed.servings) : f.servings,
    prepTime: fixed.prepTimeMin ? String(fixed.prepTimeMin) : f.prepTime,
    totalTime: fixed.totalTimeMin ? String(fixed.totalTimeMin) : f.totalTime,
    ingredientsText: text.ingredientsText,
    stepsText: text.stepsText,
    ...(fixed.language ? { language: fixed.language } : {}),
  };
}

/** Field errors keyed like `FormState` (empty object: the form can be saved). */
export function validateForm(form: FormState, ingredients: readonly RecipeIngredient[]): Record<string, string> {
  const e: Record<string, string> = {};
  if (!form.title.trim()) e.title = t.recipes.errTitle;
  const servings = parseServingsText(form.servings);
  if (servings == null) e.servings = t.recipes.errServings;
  else if (servings < 1) e.servings = t.recipes.errServingsMin;
  if (parseMinutes(form.prepTime) === null) e.prepTime = t.recipes.errTime;
  if (parseMinutes(form.totalTime) === null) e.totalTime = t.recipes.errTime;
  if (ingredients.length === 0) e.ingredientsText = t.recipes.errIngredients;
  if (parseSteps(form.stepsText).length === 0) e.stepsText = t.recipes.errSteps;
  if (form.sourceUrl.trim() && !isValidUrl(form.sourceUrl.trim())) e.sourceUrl = t.recipes.errUrl;
  return e;
}

export interface DraftInput {
  id: string;
  form: FormState;
  /** Parsed ingredient lines (with fields carried over from `existing`). */
  ingredients: RecipeIngredient[];
  /** Diet derived from the ingredients; used unless the form sets it manually. */
  derivedDiet: Diet;
  image: RecipeImageFields | undefined;
  stepPhotos: StepPhotoState;
  /** Stored version, or null for a new recipe. */
  existing: Recipe | null;
}

/**
 * The draft handed to `saveRecipe`. Optional fields are set when filled; when empty they are left
 * out, or set to an explicit `undefined` if the stored version had them (the repository merges
 * with the stored record, so a missing key would keep the old value). Fields the form does not
 * know are not part of the draft and stay as stored.
 */
export function buildDraft({ id, form, ingredients, derivedDiet, image: img, stepPhotos, existing }: DraftInput): RecipeDraft & { id: string } {
  const prep = parseMinutes(form.prepTime);
  const total = parseMinutes(form.totalTime);
  const draft: RecipeDraft & { id: string } = {
    id,
    title: form.title.trim(),
    language: form.language,
    servings: Math.round(parseServingsText(form.servings) ?? 1),
    ingredients,
    steps: stepsFromText(form.stepsText, existing),
    diet: form.dietManual ? form.diet : derivedDiet,
    temperature: form.temperature,
    tags: parseTags(form.tagsText),
  };
  const groups = [...new Set(ingredients.map((i) => i.group).filter((g): g is string => !!g))];
  // Optional fields: set when filled; explicitly cleared (undefined) when they existed before.
  const opt = draft as unknown as Record<string, unknown>;
  const setOpt = (key: string, value: unknown) => {
    if (value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)) opt[key] = value;
    else if (existing && (existing as unknown as Record<string, unknown>)[key] !== undefined) opt[key] = undefined;
  };
  setOpt('description', form.description.trim());
  setOpt('prepTimeMin', prep ?? undefined);
  setOpt('totalTimeMin', total ?? undefined);
  setOpt('ingredientGroups', groups);
  setOpt('dietManual', form.dietManual ? true : undefined);
  setOpt('cuisine', form.cuisine);
  setOpt('mealType', form.mealType);
  setOpt('sourceName', form.sourceName.trim());
  setOpt('sourceUrl', form.sourceUrl.trim());
  setOpt('image', img?.image);
  setOpt('imageThumb', img?.imageThumb);
  setOpt('imagePlaceholder', img?.imagePlaceholder);
  setOpt('stepImages', withStepKeys(stepPhotos.list, draft.steps));
  return draft;
}
