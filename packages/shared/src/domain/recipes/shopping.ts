import type { Ingredient } from '../../models/ingredient';
import type { ShoppingItem } from '../../models/shopping';
import { foldText } from '../ingredients/normalize';
import type { IngredientCatalog } from '../ingredients/catalog';
import { parseIngredientLine, sizeWord } from '../ingredients/parser';
import { ingredientCategories } from '../../../config/ingredient-categories';
import { convertAmount, getUnit, normalizeMetric, toMetric, unitsCompatible } from '../ingredients/units';

/** One displayed shopping list row; may combine several records. */
export interface ShoppingRow {
  key: string;
  text: string;
  ingredientId?: string;
  amount?: number;
  amountMax?: number;
  unit?: string;
  itemIds: string[];
  recipeIds: string[];
  checked: boolean;
  /** Who added the first record of this row (profile id). */
  addedBy?: string;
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
      if (item.amount !== undefined && item.amountMax !== undefined) r.amountMax = item.amountMax;
      if (item.unit) r.unit = item.unit;
      if (item.addedBy) r.addedBy = item.addedBy;
      rows.push(r);
      continue;
    }
    row.itemIds.push(item.id);
    for (const rid of item.recipeIds ?? []) if (!row.recipeIds.includes(rid)) row.recipeIds.push(rid);
    if (row.amount !== undefined && item.amount !== undefined) {
      // ranges: lower and upper values are summed separately ("2–3" + "1" = "3–4")
      const ranged = row.amountMax !== undefined || item.amountMax !== undefined;
      const rowMax = row.amountMax ?? row.amount;
      const itemMax = item.amountMax ?? item.amount;
      const ru = getUnit(row.unit);
      const iu = getUnit(item.unit);
      let min: number;
      let max: number;
      let unit = row.unit;
      if (row.unit === item.unit || !ru?.factor || !iu?.factor) {
        min = row.amount + item.amount;
        max = rowMax + itemMax;
      } else {
        // sum in base unit (g / ml), then normalise
        unit = ru.kind === 'mass' ? 'g' : 'ml';
        const toBase = (n: number, u: string | undefined) => convertAmount(n, u!, unit!) ?? 0;
        min = toBase(row.amount, row.unit) + toBase(item.amount, item.unit);
        max = toBase(rowMax, row.unit) + toBase(itemMax, item.unit);
      }
      const n = unit === 'g' || unit === 'ml' ? normalizeMetric({ amount: min, ...(ranged ? { amountMax: max } : {}), unit }) : { amount: min, amountMax: max, unit };
      row.amount = n.amount === undefined ? undefined : roundSum(n.amount);
      if (ranged && n.amountMax !== undefined) row.amountMax = roundSum(n.amountMax);
      else delete row.amountMax;
      if (n.unit) row.unit = n.unit;
    }
  }
  return rows.sort((a, b) => Number(a.checked) - Number(b.checked));
}

/** Avoids float noise like 0.30000000000000004 after summing. */
function roundSum(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export interface ParsedShoppingEntry {
  text: string;
  ingredientId?: string;
  amount?: number;
  amountMax?: number;
  unit?: string;
}

/**
 * Size words typed directly before the name stay in the text ("4 große Kartoffeln" →
 * "große Kartoffeln", decision 243); the parser had moved them into the note. Size words
 * before a unit ("1 kl. Bund Koriander") still describe the unit and stay in the note.
 */
function typedText(line: string, name: string, note: string | undefined): string {
  const at = line.lastIndexOf(name);
  const before = at > 0 ? line.slice(0, at) : '';
  const words = /\s$/.test(before) ? before.trim().split(/\s+/) : [];
  const kept: string[] = [];
  const notes = note ? note.split(', ') : [];
  for (let w = words.at(-1); w !== undefined && sizeWord(w); w = words.at(-1)) {
    const i = notes.indexOf(sizeWord(w)!);
    if (i < 0) break;
    notes.splice(i, 1);
    kept.unshift(words.pop()!);
  }
  return [[...kept, name].join(' '), ...notes].filter(Boolean).join(', ');
}

/** Below this catalog score a typed entry is not tied to the ingredient (no merging with recipe items). */
const TYPED_MATCH_MIN_SCORE = 0.95;

function matchTyped(name: string, catalog: Pick<IngredientCatalog, 'match'>): Ingredient | undefined {
  const m = catalog.match(name);
  return m && m.score >= TYPED_MATCH_MIN_SCORE ? m.ingredient : undefined;
}

/**
 * Catalog ingredient for the text of a shopping entry ("große Kartoffeln", "Mehl, gesiebt"), by the
 * same rule as typed entries: only a clear match counts. Used when an entry is renamed (decision 242).
 */
export function matchShoppingText(text: string, catalog: Pick<IngredientCatalog, 'match'>): string | undefined {
  const line = text.trim();
  if (!line) return undefined;
  return matchTyped(parseIngredientLine(line).name || line, catalog)?.id;
}

/**
 * Turns typed text into a shopping entry: "200 g Mehl", "2 Zwiebeln", "Spülmittel".
 * The typed text is kept as it is (without amount and unit, decision 73). A clear catalog
 * match adds the ingredient id, so the entry combines with the same ingredient from recipes.
 * Imperial units are converted to metric.
 * `forceIngredientId` is used when the user picked an autocomplete suggestion; then the
 * catalog name is shown.
 */
export function parseShoppingEntry(
  input: string,
  catalog: Pick<IngredientCatalog, 'match' | 'get'>,
  forceIngredientId?: string,
): ParsedShoppingEntry | undefined {
  const line = input.trim();
  if (!line) return undefined;
  const parsed = parseIngredientLine(line);
  const hasAmount = parsed.amount !== undefined && !!parsed.name;
  const typed = hasAmount ? typedText(line, parsed.name, parsed.note) : line;
  const ing = forceIngredientId ? catalog.get(forceIngredientId) : matchTyped(parsed.name || line, catalog);
  const out: ParsedShoppingEntry = { text: forceIngredientId && ing ? ing.name : typed };
  if (ing) out.ingredientId = ing.id;
  if (hasAmount) {
    const metric = toMetric(
      { amount: parsed.amount!, ...(parsed.amountMax !== undefined ? { amountMax: parsed.amountMax } : {}), ...(parsed.unit ? { unit: parsed.unit } : {}) },
      ing?.densityGPerMl !== undefined ? { densityGPerMl: ing.densityGPerMl } : {},
    );
    if (metric.amount !== undefined) out.amount = metric.amount;
    if (metric.amount !== undefined && metric.amountMax !== undefined) out.amountMax = metric.amountMax;
    if (metric.unit) out.unit = metric.unit;
  }
  return out;
}

/**
 * Splits a typed line into several entries at commas, semicolons, line breaks and the
 * word "und" (decision 74): "milch, brot und eier" → ["milch", "brot", "eier"].
 * A decimal comma ("1,5 kg Mehl") does not split.
 */
export function splitShoppingInput(input: string): string[] {
  return input
    .split(/(?<!\d),|,(?!\d)|;|\n|\s+und\s+|\s+&\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export interface ShoppingGroup {
  /** Category id, or 'done' for the checked rows at the end. */
  id: string;
  rows: ShoppingRow[];
}

/**
 * Groups the open rows by ingredient category in supermarket order (config
 * `ingredientCategories`); rows without a known category go to 'other'. Checked
 * rows come last in one group 'done', except those in `keepInPlace` (ticked since the
 * last pause): they stay in their category until the page lets them all move down
 * together (decision 233), so a tap does not make anything jump.
 */
export function groupShoppingRows(
  rows: ShoppingRow[],
  categoryOf: (ingredientId: string) => string | undefined,
  keepInPlace: ReadonlySet<string> = new Set(),
): ShoppingGroup[] {
  const order = new Map(ingredientCategories.map((c, i) => [c.id, i]));
  const byCat = new Map<string, ShoppingRow[]>();
  const done: ShoppingRow[] = [];
  for (const r of rows) {
    const pinned = r.itemIds.some((id) => keepInPlace.has(id));
    if (r.checked && !pinned) {
      done.push(r);
      continue;
    }
    const raw = r.ingredientId ? categoryOf(r.ingredientId) : undefined;
    const cat = raw && order.has(raw) ? raw : 'other';
    const list = byCat.get(cat) ?? [];
    list.push(r);
    byCat.set(cat, list);
  }
  const groups: ShoppingGroup[] = [...byCat.entries()]
    .sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
    .map(([id, list]) => ({ id, rows: list }));
  if (done.length) groups.push({ id: 'done', rows: done });
  return groups;
}
