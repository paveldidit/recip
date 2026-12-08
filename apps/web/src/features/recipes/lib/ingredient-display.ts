import { formatQuantity, scaleIngredient, type RecipeIngredient } from '@recip/shared';

export interface IngredientDisplay {
  /** "200 g" – empty when the ingredient has no amount. */
  quantity: string;
  name: string;
  note?: string;
  optional: boolean;
}

/** Display parts of one ingredient scaled by `factor` (servings / base servings). */
export function displayIngredient(ing: RecipeIngredient, factor = 1): IngredientDisplay {
  const scaled = scaleIngredient(ing, factor);
  const out: IngredientDisplay = {
    quantity: formatQuantity(scaled),
    name: scaled.name?.trim() || scaled.raw.trim(),
    optional: !!scaled.optional,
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
