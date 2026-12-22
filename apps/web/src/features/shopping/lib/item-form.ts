import { NUMBER_PATTERN, RANGE_SEPARATOR_PATTERN, findUnit, formatAmount, formatQuantity, getUnit, parseNumber, type ShoppingRow, type ShoppingRowBuyAs } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import type { RecipeRef, ShoppingRowChanges } from '../../../services/shopping';

/** Fields of "Eintrag bearbeiten" (decision 242), as typed. */
export interface ShoppingItemFields {
  /** "2", "1,5", "½", "2–3" or empty. */
  amount: string;
  /** Unit id ("g", "Bund") or free text; empty = none. */
  unit: string;
  /** Text including descriptive words ("große Kartoffeln"). */
  name: string;
}

/** "1 ½", "0,25", "1500" – an amount `parseAmount` reads back (no thousands separator). */
function amountText(value: number, unit: string | undefined): string {
  return value >= 1000 ? String(Math.round(value * 100) / 100).replace('.', ',') : formatAmount(value, unit);
}

export function rowToFields(row: Pick<ShoppingRow, 'text' | 'amount' | 'amountMax' | 'unit'>): ShoppingItemFields {
  let amount = '';
  if (row.amount !== undefined) {
    amount = amountText(row.amount, row.unit);
    if (row.amountMax !== undefined) amount += `–${amountText(row.amountMax, row.unit)}`;
  }
  return { amount, unit: row.unit ?? '', name: row.text };
}

const AMOUNT_RE = new RegExp(`^(${NUMBER_PATTERN})(?:${RANGE_SEPARATOR_PATTERN}(${NUMBER_PATTERN}))?$`, 'i');

/** "2–3" → {amount 2, amountMax 3}; empty → {}; unreadable → undefined. */
export function parseAmount(text: string): { amount?: number; amountMax?: number } | undefined {
  const s = text.trim();
  if (!s) return {};
  const m = AMOUNT_RE.exec(s);
  const amount = m ? parseNumber(m[1]!.trim()) : undefined;
  if (amount === undefined) return undefined;
  const max = m?.[2] ? parseNumber(m[2].trim()) : undefined;
  return max !== undefined && max > amount ? { amount, amountMax: max } : { amount };
}

export type FieldsResult = { ok: true; changes: ShoppingRowChanges } | { ok: false; error: 'name' | 'amount' };

/** Checks the fields and turns them into changes for `updateShoppingRow`. */
export function fieldsToChanges(f: ShoppingItemFields): FieldsResult {
  const text = f.name.replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, error: 'name' };
  const a = parseAmount(f.amount);
  if (!a) return { ok: false, error: 'amount' };
  const free = f.unit.replace(/\s+/g, ' ').trim();
  const unit = free ? (getUnit(free)?.id ?? findUnit(free)?.id ?? free) : undefined;
  return { ok: true, changes: { text, amount: a.amount, amountMax: a.amountMax, unit } };
}

/** The row as one line, quantity first: "4 große Kartoffeln", "500 g Mehl", "2–3 Eier" (decision 243). */
export function rowLabel(row: Pick<ShoppingRow, 'text' | 'amount' | 'amountMax' | 'unit'>): { quantity: string; text: string } {
  const quantity = formatQuantity({
    ...(row.amount !== undefined ? { amount: row.amount } : {}),
    ...(row.amountMax !== undefined ? { amountMax: row.amountMax } : {}),
    ...(row.unit ? { unit: row.unit } : {}),
  });
  return { quantity, text: row.text };
}

/**
 * Changes from "Eintrag bearbeiten" for a product row (decision 253). `move`: only the shop may
 * have changed, the records stay as they are. Otherwise the row becomes one entry of the product
 * (same name as shown) that is not converted again; a new name is matched in the catalog.
 */
export function productRowChanges(
  row: Pick<ShoppingRow, 'text' | 'amount' | 'amountMax' | 'unit' | 'ingredientId'>,
  changes: ShoppingRowChanges,
): { move: true } | { move: false; changes: ShoppingRowChanges } {
  const same =
    changes.text === row.text && changes.amount === row.amount && changes.amountMax === row.amountMax && (changes.unit ?? '') === (row.unit ?? '');
  if (same) return { move: true };
  return { move: false, changes: changes.text === row.text && row.ingredientId ? { ...changes, ingredientId: row.ingredientId } : changes };
}

/** Small line under a product row: "für 2 EL Saft, Schale", "für 3 ganze, 2 Eigelb" (decision 253). */
export function buyForText(b: ShoppingRowBuyAs | undefined): string | undefined {
  if (!b || b.parts.length === 0) return undefined;
  const parts = b.parts.map((p) => {
    const q = p.amount !== undefined ? formatQuantity({ amount: p.amount, ...(p.amountMax !== undefined ? { amountMax: p.amountMax } : {}), ...(p.unit ? { unit: p.unit } : {}) }) : '';
    return q ? `${q} ${p.label}` : p.label;
  });
  if (b.whole) parts.unshift(fmt(t.shopping.buyWhole, { n: b.whole }));
  return fmt(t.shopping.buyFor, { parts: parts.join(', ') });
}

/** A recipe of a shopping row in "Eintrag bearbeiten" (decision 257). */
export interface RowRecipeLink {
  id: string;
  title: string;
  /** Route to open: the recipe, or its review in the editor while it waits under "Neu importiert". */
  to: string;
}

/**
 * The recipes a row comes from, in the row's order, for the sheet "Eintrag bearbeiten" (decision 257).
 * Deleted recipes (not in `refs`) are left out.
 */
export function rowRecipeLinks(recipeIds: readonly string[], refs: ReadonlyMap<string, RecipeRef>): RowRecipeLink[] {
  const out: RowRecipeLink[] = [];
  for (const id of recipeIds) {
    const r = refs.get(id);
    if (!r || out.some((l) => l.id === id)) continue;
    out.push({ id, title: r.title, to: r.inbox ? `/recipes/${id}/edit?review=1` : `/recipes/${id}` });
  }
  return out;
}
