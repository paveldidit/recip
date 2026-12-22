import type { Ingredient } from '../../models/ingredient';
import type { ShoppingItem } from '../../models/shopping';
import { foldText } from '../ingredients/normalize';
import type { IngredientCatalog } from '../ingredients/catalog';
import { leadingSizeWords, parseIngredientLine } from '../ingredients/parser';
import { ingredientCategories } from '../../../config/ingredient-categories';
import { convertAmount, getUnit, normalizeMetric, toMetric, unitsCompatible } from '../ingredients/units';
import { buyAsRows, type ShoppingRowBuyAs } from './buy-as';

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
  /** Shop of all records of the row; rows never span shops (decision 244). */
  storeId?: string;
  /**
   * Set when the row shows pieces of a product bought for parts ("1 Zitrone" for juice and zest,
   * decision 253); `ingredientId` is then the product and `amount` the piece count.
   */
  buyAs?: ShoppingRowBuyAs;
}

/** A plain number or "Stk.": both count whole pieces ("1 Ei", "3 Stk. Eier"; decision 262). */
const isPieceUnit = (unit: string | undefined) => !unit || getUnit(unit)?.id === 'Stk';
const canSum = (a: string | undefined, b: string | undefined) => unitsCompatible(a, b) || (isPieceUnit(a) && isPieceUnit(b));

/**
 * Combines items of the same ingredient with compatible units for display
 * (200 g + 100 g Mehl = 300 g Mehl). Records stay separate for clean merging.
 * A plain number and "Stk." are the same unit (decision 262).
 * Checked and unchecked items are never combined, nor items of different shops
 * (decision 244: "Mehl" in shop A and in shop B stay two rows).
 * Order (decision 256): newest first, entries added together in the order they were added
 * (`addedIndex`, the recipe's order); rows of records without `createdAt` (older app versions) last,
 * in the order of their ids as before.
 * A combined row stands at its oldest record, so it does not move when the same ingredient comes
 * from another recipe. The order does not depend on ticks: ticking or unticking a row does not move
 * it; `groupShoppingRows` puts the checked rows under "Erledigt".
 * With a catalog, parts of a product ("Zitronensaft") are shown as pieces of it (decision 253,
 * `buyAsRows`); the rows of one product stand together, per shop the organic row first.
 */
export function aggregateShopping(items: ShoppingItem[], catalog?: Pick<IngredientCatalog, 'get'>): ShoppingRow[] {
  // oldest first: a row is made at its oldest record and shows that record's text
  const ordered = items.filter((i) => !i.deleted).sort(olderFirst);
  /** Rows in the order they were made; a product's rows stay one unit. */
  const units: ShoppingRow[][] = [];
  const undated: ShoppingRow[][] = [];
  const unitsOf = (anchor: ShoppingItem) => (anchor.createdAt ? units : undated);
  const rows: ShoppingRow[] = [];
  const buy = catalog ? buyAsRows(ordered, catalog) : undefined;
  const emitted = new Set<number>();
  for (const item of ordered) {
    const block = buy?.blockOf.get(item.id);
    if (block !== undefined) {
      if (!emitted.has(block)) {
        emitted.add(block);
        const list = buy!.blocks[block]!.map((r) => ({ ...r, itemIds: [...r.itemIds], recipeIds: [...r.recipeIds] }));
        rows.push(...list);
        unitsOf(item).push(list);
      }
      continue;
    }
    const key = item.ingredientId ?? foldText(item.text);
    const row = rows.find(
      (r) =>
        !r.buyAs &&
        r.checked === item.checked &&
        (r.storeId ?? '') === (item.storeId ?? '') &&
        (r.ingredientId ?? foldText(r.text)) === key &&
        ((r.amount === undefined && item.amount === undefined && r.unit === item.unit) ||
          (r.amount !== undefined && item.amount !== undefined && canSum(r.unit, item.unit))),
    );
    if (!row) {
      const r: ShoppingRow = {
        key: `${key}|${item.unit ?? ''}|${item.checked ? 1 : 0}|${item.storeId ?? ''}|${item.id}`,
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
      if (item.storeId) r.storeId = item.storeId;
      rows.push(r);
      unitsOf(item).push([r]);
      continue;
    }
    row.itemIds.push(item.id);
    for (const rid of item.recipeIds ?? []) if (!row.recipeIds.includes(rid)) row.recipeIds.push(rid);
    if (row.amount !== undefined && item.amount !== undefined) {
      // ranges: lower and upper values are summed separately ("2–3" + "1" = "3–4")
      const ranged = row.amountMax !== undefined || item.amountMax !== undefined;
      const rowMax = row.amountMax ?? row.amount;
      const itemMax = item.amountMax ?? item.amount;
      // "1 Ei" + "3 Stk. Eier" = "4 Eier": without "Stk." as soon as one record has none, and the name in the plural
      if (isPieceUnit(row.unit) && isPieceUnit(item.unit)) {
        if (!item.unit) delete row.unit;
        if (rowMax <= 1 && itemMax > 1) row.text = item.text;
      }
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
  // newest first: the reverse of the order the rows were made in; undated rows after them
  return [...units.reverse(), ...undated].flat();
}

/**
 * Age order of records, oldest first (decision 256): without `createdAt` first, by id; then by
 * `createdAt`; entries added together by `addedIndex` descending, so that newest-first shows them
 * in the order they were added.
 */
function olderFirst(a: ShoppingItem, b: ShoppingItem): number {
  const ca = a.createdAt ?? '';
  const cb = b.createdAt ?? '';
  if (ca !== cb) return ca < cb ? -1 : 1;
  const ia = a.addedIndex ?? 0;
  const ib = b.addedIndex ?? 0;
  if (ia !== ib) return ib - ia;
  if (!a.createdAt) return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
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
  const notes = note ? note.split(', ') : [];
  // the longest run of size words that ends right before the name, as typed ("mittelgroße bis große ")
  for (let start = 0; start < at; start++) {
    if (start > 0 && !/\s/.test(line[start - 1]!)) continue;
    const { sizes, length } = leadingSizeWords(line.slice(start));
    if (length === 0 || start + length !== at || !sizes.every((s) => notes.includes(s))) continue;
    for (const s of sizes) notes.splice(notes.indexOf(s), 1);
    return [line.slice(start, at) + name, ...notes].join(', ');
  }
  return [name, ...notes].join(', ');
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
 * together (decision 233), so a tap does not make anything jump. Rows keep the order of `rows`,
 * which does not depend on ticks (decision 256): a pinned row stays at its exact place.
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

/** Tab of the shopping list (decision 244): all entries, entries without a shop, or one shop id. */
export type ShoppingTab = string;
export const ALL_STORES_TAB = 'all';
export const NO_STORE_TAB = 'none';

/** Shops in the order of the sheet "Läden": `order`, then name, then id (the same on both phones). */
export function sortStores<T extends { id: string; name: string; order: number; deleted?: boolean }>(stores: readonly T[]): T[] {
  return stores
    .filter((s) => !s.deleted)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'de') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * The tab an entry belongs to besides "Alle": its shop, or 'none' when it has no shop or the
 * shop no longer exists (deleted on the other phone while the entry was moved there).
 */
export function storeTabOf(storeId: string | undefined, storeIds: ReadonlySet<string>): string {
  return storeId && storeIds.has(storeId) ? storeId : NO_STORE_TAB;
}

/** The rows (or records) shown in a tab. 'all' shows everything. */
export function filterByStoreTab<T extends { storeId?: string }>(rows: readonly T[], tab: ShoppingTab, storeIds: ReadonlySet<string>): T[] {
  if (tab === ALL_STORES_TAB) return [...rows];
  return rows.filter((r) => storeTabOf(r.storeId, storeIds) === tab);
}

/** Open (unchecked) rows per tab, including 'all' and 'none'. */
export function openCountsByTab(rows: readonly ShoppingRow[], storeIds: ReadonlySet<string>): Map<string, number> {
  const counts = new Map<string, number>([[ALL_STORES_TAB, 0], [NO_STORE_TAB, 0]]);
  for (const id of storeIds) counts.set(id, 0);
  for (const r of rows) {
    if (r.checked) continue;
    counts.set(ALL_STORES_TAB, counts.get(ALL_STORES_TAB)! + 1);
    const tab = storeTabOf(r.storeId, storeIds);
    counts.set(tab, (counts.get(tab) ?? 0) + 1);
  }
  return counts;
}

/**
 * Order of the tabs after "Alle" (decision 278): shop ids and 'none', most open entries first.
 * Equal counts keep the order of `sorted` (sheet "Läden"), "Ohne Laden" after them.
 */
export function storeTabOrder(sorted: readonly { id: string }[], counts: ReadonlyMap<string, number>): string[] {
  const count = (id: string) => counts.get(id) ?? 0;
  return [...sorted.map((s) => s.id), NO_STORE_TAB].sort((a, b) => count(b) - count(a));
}

/**
 * The order while the list stays open (decision 278): places never change, new shops go to the end.
 * Deleted shops stay in the order (the caller skips them), so an undo puts them back in their place.
 * Returns `order` itself when there is nothing to add.
 */
export function extendTabOrder(order: readonly string[], sorted: readonly { id: string }[]): readonly string[] {
  const added = sorted.filter((s) => !order.includes(s.id)).map((s) => s.id);
  return added.length ? [...order, ...added] : order;
}

/**
 * The tab to show: the remembered one if it still exists, otherwise "Alle" (decision 244).
 * "Ohne Laden" only exists while there are shops.
 */
export function resolveShoppingTab(remembered: string | undefined, storeIds: ReadonlySet<string>): ShoppingTab {
  if (!remembered || remembered === ALL_STORES_TAB) return ALL_STORES_TAB;
  if (remembered === NO_STORE_TAB) return storeIds.size > 0 ? NO_STORE_TAB : ALL_STORES_TAB;
  return storeIds.has(remembered) ? remembered : ALL_STORES_TAB;
}

/**
 * New `order` values after moving the shop at `from` to `to` (list in the order of the sheet "Läden"). Only shops whose
 * value changes are returned, so a move writes as few records as possible.
 */
export function reorderStores<T extends { id: string; order: number }>(sorted: readonly T[], from: number, to: number): { id: string; order: number }[] {
  if (from === to || from < 0 || to < 0 || from >= sorted.length || to >= sorted.length) return [];
  const list = [...sorted];
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved!);
  return list.map((s, i) => ({ id: s.id, order: i, prev: s.order })).filter((s) => s.order !== s.prev).map(({ id, order }) => ({ id, order }));
}
