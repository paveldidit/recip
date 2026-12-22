import {
  convertImperialInText,
  findAllStepAmountSpans,
  findStepAmountSpans,
  formatAmount,
  formatQuantity,
  impliedIngredients,
  scaleIngredient,
  scaleStepText,
  stepIngredientAmounts,
  type Ingredient,
  type Language,
  type RecipeIngredient,
  type StepAmountSource,
} from '@recip/shared';

export interface IngredientDisplay {
  /** "200 g" – empty when the ingredient has no amount. */
  quantity: string;
  name: string;
  /** The name was replaced by `rename` (German name in an English recipe); otherwise it is in the recipe's language. */
  renamed?: true;
  note?: string;
  optional: boolean;
  /** The import guessed the amount (RecipeIngredient.amountUncertain) – show "Menge geraten". */
  guessed: boolean;
}

/**
 * Display parts of one ingredient scaled by `factor` (servings / base servings).
 * `rename` may replace the name (German names for English recipes).
 */
export function displayIngredient(ing: RecipeIngredient, factor = 1, rename?: (ing: RecipeIngredient) => string | undefined): IngredientDisplay {
  const scaled = scaleIngredient(ing, factor);
  const renamed = rename?.(ing);
  const out: IngredientDisplay = {
    quantity: formatQuantity(scaled),
    name: renamed || scaled.name?.trim() || scaled.raw.trim(),
    optional: !!scaled.optional,
    guessed: !!ing.amountUncertain && ing.amount !== undefined,
  };
  if (renamed) out.renamed = true;
  if (scaled.note) out.note = scaled.note;
  return out;
}

/** Servings → scale factor (guards against broken base servings). */
export function scaleFactor(servings: number, base: number): number {
  return base > 0 ? servings / base : 1;
}

/** Groups consecutive ingredients by their `group` heading (undefined = no heading). */
export function groupIngredients<T extends { group?: string | undefined }>(items: T[]): { group?: string; items: { item: T; index: number }[] }[] {
  const out: { group?: string; items: { item: T; index: number }[] }[] = [];
  items.forEach((item, index) => {
    const last = out[out.length - 1];
    if (last && last.group === item.group) last.items.push({ item, index });
    else out.push({ ...(item.group ? { group: item.group } : {}), items: [{ item, index }] });
  });
  return out;
}

/**
 * Step text as shown: English recipes get °F, inches, cups, oz and lb in metric. Imports
 * convert this already; doing it again here also covers hand-written and older recipes
 * (the conversion leaves metric text untouched).
 */
export function displayStep(text: string, language: Language | undefined): string {
  return language === 'en' ? convertImperialInText(text) : text;
}

type Lookup = (id: string) => Ingredient | undefined;

/**
 * Step text as shown for the chosen servings: imperial values converted and the amounts written next to an
 * ingredient scaled ("2 EL Öl" → "4 EL Öl" for twice the servings), so the text matches "Dafür brauchst du".
 * `earlier` are the steps before this one; they matter when an ingredient stands in several sections (F65).
 */
export function displayScaledStep(
  text: string,
  language: Language | undefined,
  ingredients: RecipeIngredient[],
  factor: number,
  lookup: Lookup,
  earlier: string[] = [],
): string {
  const shown = displayStep(text, language);
  if (factor === 1) return shown;
  return scaleStepText(shown, findStepAmountSpans(shown, ingredients, lookup, earlier.map((s) => displayStep(s, language))), factor, formatAmount);
}

/** All steps as in {@link displayScaledStep}, for the recipe page. */
export function displayScaledSteps(steps: string[], language: Language | undefined, ingredients: RecipeIngredient[], factor: number, lookup: Lookup): string[] {
  const shown = steps.map((s) => displayStep(s, language));
  if (factor === 1) return shown;
  const spans = findAllStepAmountSpans(shown, ingredients, lookup);
  return shown.map((s, i) => scaleStepText(s, spans[i] ?? [], factor, formatAmount));
}

export interface StepIngredientDisplay extends IngredientDisplay {
  source: StepAmountSource;
  /** Whole amount of the ingredient list ("5 EL") when the step needs only a part of it. */
  total?: string;
  /** Section heading, when the same ingredient of another section is shown too ("Für den Teig", F65). */
  section?: string;
}

/**
 * "Dafür brauchst du" for one step (decision 166): the part the step names ("2 EL Öl"), half or the rest,
 * only the name for water and salt used as a tool (F20) and for "etwas Öl" (F67), otherwise the whole list amount. Scaled by `factor` like the ingredient list.
 * Salt, pepper, oil and water the list lacks come last, by name or with the amount the step names (F48); with
 * `rename` (German names for English recipes) in German.
 */
export function displayStepIngredients(
  steps: string[],
  index: number,
  language: Language | undefined,
  ingredients: RecipeIngredient[],
  factor: number,
  lookup: Lookup,
  rename?: (ing: RecipeIngredient) => string | undefined,
): StepIngredientDisplay[] {
  const shown = steps.map((s) => displayStep(s, language));
  return stepIngredientAmounts(shown, index, ingredients, lookup, language).items.map(({ ingredient, source, quantity, implied, section }) => {
    if (implied) {
      const name = rename ? impliedIngredients.find((d) => d.kind === implied)?.name.de : undefined;
      const shownLine = name ? { ...ingredient, name, raw: name } : ingredient;
      // the step's own amount ("2 EL Öl erhitzen") scales with the servings; otherwise the name only
      return { ...displayIngredient(quantity ? { ...shownLine, ...quantity } : shownLine, factor), ...(name ? { renamed: true as const } : {}), source };
    }
    const whole = displayIngredient(ingredient, factor, rename);
    const heading = section ? { section } : {};
    // water or salt as a tool ("in Salzwasser kochen") and "etwas Öl": name only, no amount, no "von …" (F20, F67)
    if (source === 'utility' || source === 'some') return { ...whole, ...heading, quantity: '', guessed: false, source };
    if (!quantity) return { ...whole, ...heading, source };
    const { amount: _a, amountMax: _m, unit: _u, amountUncertain: _g, ...rest } = ingredient;
    const part = displayIngredient({ ...rest, ...quantity }, factor, rename);
    return { ...part, ...heading, source, ...(whole.quantity ? { total: whole.quantity } : {}) };
  });
}
