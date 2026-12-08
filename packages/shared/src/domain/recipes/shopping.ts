import type { ShoppingItem } from '../../models/shopping';
import { foldText } from '../ingredients/normalize';
import { convertAmount, getUnit, normalizeMetric, unitsCompatible } from '../ingredients/units';

/** One displayed shopping list row; may combine several records. */
export interface ShoppingRow {
  key: string;
  text: string;
  ingredientId?: string;
  amount?: number;
  unit?: string;
  itemIds: string[];
  recipeIds: string[];
  checked: boolean;
}

/**
 * Combines items of the same ingredient with compatible units for display
 * (200 g + 100 g Mehl = 300 g Mehl). Records stay separate for clean merging.
 * Checked and unchecked items are never combined. Unchecked rows first.
 */
export function aggregateShopping(items: ShoppingItem[]): ShoppingRow[] {
  const rows: ShoppingRow[] = [];
  for (const item of items) {
    if (item.deleted) continue;
    const key = item.ingredientId ?? foldText(item.text);
    const row = rows.find(
      (r) =>
        r.checked === item.checked &&
        (r.ingredientId ?? foldText(r.text)) === key &&
        ((r.amount === undefined && item.amount === undefined && r.unit === item.unit) ||
          (r.amount !== undefined && item.amount !== undefined && unitsCompatible(r.unit, item.unit))),
    );
    if (!row) {
      const r: ShoppingRow = {
        key: `${key}|${item.unit ?? ''}|${item.checked ? 1 : 0}|${item.id}`,
        text: item.text,
        itemIds: [item.id],
        recipeIds: [...(item.recipeIds ?? [])],
        checked: item.checked,
      };
      if (item.ingredientId) r.ingredientId = item.ingredientId;
      if (item.amount !== undefined) r.amount = item.amount;
      if (item.unit) r.unit = item.unit;
      rows.push(r);
      continue;
    }
    row.itemIds.push(item.id);
    for (const rid of item.recipeIds ?? []) if (!row.recipeIds.includes(rid)) row.recipeIds.push(rid);
    if (row.amount !== undefined && item.amount !== undefined) {
      const ru = getUnit(row.unit);
      const iu = getUnit(item.unit);
      if (row.unit === item.unit || !ru?.factor || !iu?.factor) {
        row.amount += item.amount;
      } else {
        // sum in base unit (g / ml), then normalise
        const base = ru.kind === 'mass' ? 'g' : 'ml';
        const sum = (convertAmount(row.amount, row.unit!, base) ?? 0) + (convertAmount(item.amount, item.unit!, base) ?? 0);
        const n = normalizeMetric({ amount: sum, unit: base });
        row.amount = n.amount;
        row.unit = n.unit;
      }
    }
  }
  return rows.sort((a, b) => Number(a.checked) - Number(b.checked));
}
