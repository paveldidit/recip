import { convertImperialInText, formatQuantity, scaleIngredient, type Language, type RecipeIngredient } from '@recip/shared';

export interface IngredientDisplay {
  /** "200 g" – empty when the ingredient has no amount. */
  quantity: string;
  name: string;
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
  const out: IngredientDisplay = {
    quantity: formatQuantity(scaled),
    name: rename?.(ing) || scaled.name?.trim() || scaled.raw.trim(),
    optional: !!scaled.optional,
    guessed: !!ing.amountUncertain && ing.amount !== undefined,
  };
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
