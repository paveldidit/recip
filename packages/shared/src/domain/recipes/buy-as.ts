import type { BuyAs, Ingredient } from '../../models/ingredient';
import type { ShoppingItem } from '../../models/shopping';
import type { IngredientCatalog } from '../ingredients/catalog';
import { germanPlural } from '../ingredients/translate';
import { convertAmount, getUnit, normalizeMetric } from '../ingredients/units';
import { buyAsOrganicPrefix, buyAsParts } from '../../../config/buy-as';

/**
 * "Einkaufen als" (decision 253): parts of a product on the shopping list (lemon juice, lemon
 * zest, egg yolk) are shown as pieces of the product ("1 Zitrone"). Only the display converts;
 * records keep ingredient, amount and text, so existing entries and catalog changes take effect
 * at once and sync stays as it is.
 */

/** A valid "Einkaufen als" of an ingredient, with the product resolved. */
export interface ResolvedBuyAs {
  product: Ingredient;
  part: string;
  perPiece?: { amount: number; unit?: string };
  organic: boolean;
}

/**
 * The product an ingredient is bought as, or undefined. Invalid settings are ignored: an unknown
 * product, the ingredient itself, or a product that has a `buyAs` of its own (no chains or circles).
 */
export function resolveBuyAs(ingredientId: string | undefined, catalog: Pick<IngredientCatalog, 'get'>): ResolvedBuyAs | undefined {
  if (!ingredientId) return undefined;
  const b = catalog.get(ingredientId)?.buyAs;
  if (!b || b.id === ingredientId) return undefined;
  const product = catalog.get(b.id);
  if (!product || product.buyAs) return undefined;
  const per = b.perPiece && b.perPiece.amount > 0 ? b.perPiece : undefined;
  return { product, part: b.part || ingredientId, ...(per ? { perPiece: per } : {}), organic: !!b.organic };
}

/** What a product row on the shopping list is for: "für 2 EL Saft, Schale" (decision 253). */
export interface ShoppingRowBuyAs {
  /** Bought organic ("1 Bio-Zitrone"), because of the zest or an organic whole fruit. */
  organic: boolean;
  /** Whole pieces among the row's records ("3 Eier" from a recipe next to "2 Eigelb"). */
  whole?: number;
  /** Parts of the row's records in config order, with the summed amount where it is shown. */
  parts: { part: string; label: string; amount?: number; amountMax?: number; unit?: string }[];
}

/** Output of `buyAsRows`: one block of rows per product (per shop the organic row first), keyed by any record id of the block. */
export interface BuyAsBlocks {
  /** record id → block index */
  blockOf: Map<string, number>;
  blocks: BuyAsRow[][];
}

/** Like `ShoppingRow` (shopping.ts); repeated here to avoid an import cycle. */
export interface BuyAsRow {
  key: string;
  text: string;
  ingredientId: string;
  amount: number;
  itemIds: string[];
  recipeIds: string[];
  checked: boolean;
  addedBy?: string;
  storeId?: string;
  buyAs: ShoppingRowBuyAs;
}

const EPS = 1e-9;
const ceilPieces = (n: number) => Math.max(0, Math.ceil(n - EPS));
const isCount = (unit: string | undefined) => !unit || getUnit(unit)?.id === 'Stk';
/** "Bio-Zitrone", "Bio Zitronen", "Zitrone (bio)" */
const ORGANIC_RE = /(^|[^\p{L}])bio($|[^\p{L}])/iu;

/** Pieces a part record needs; `undefined` = no amount or no convertible unit (at least one piece). */
function partPieces(item: ShoppingItem, b: ResolvedBuyAs): number | undefined {
  const q = item.amountMax ?? item.amount;
  if (q === undefined) return undefined;
  const per = b.perPiece;
  // a number without unit counts pieces of the product ("Saft von 1 Zitrone"), or parts when one
  // piece yields a count (2 Eigelb = 2 Eier)
  if (isCount(item.unit)) return per && !per.unit ? q / per.amount : q;
  if (!per?.unit) return undefined;
  const c = convertAmount(q, item.unit!, per.unit);
  return c === undefined ? undefined : c / per.amount;
}

interface PartNeed {
  sum: number;
  atLeastOne: boolean;
}

/** Needed pieces per part: summed over the records, at least one for a record without amount. */
function needs(records: { item: ShoppingItem; b: ResolvedBuyAs }[]): Map<string, number> {
  const byPart = new Map<string, PartNeed>();
  for (const { item, b } of records) {
    const n = byPart.get(b.part) ?? { sum: 0, atLeastOne: false };
    const p = partPieces(item, b);
    if (p === undefined) n.atLeastOne = true;
    else n.sum += p;
    byPart.set(b.part, n);
  }
  return new Map([...byPart].map(([part, n]) => [part, Math.max(n.sum, n.atLeastOne ? 1 : 0)]));
}

const maxOf = (m: Map<string, number>) => Math.max(0, ...m.values());

/** Sums amounts of one part for the small line; undefined when one record has none or units differ. */
function sumAmounts(items: ShoppingItem[]): { amount: number; amountMax?: number; unit?: string } | undefined {
  if (items.some((i) => i.amount === undefined)) return undefined;
  const first = items[0]!;
  const ranged = items.some((i) => i.amountMax !== undefined);
  if (items.every((i) => (i.unit ?? '') === (first.unit ?? ''))) {
    const amount = items.reduce((s, i) => s + i.amount!, 0);
    const max = items.reduce((s, i) => s + (i.amountMax ?? i.amount!), 0);
    return { amount: round(amount), ...(ranged ? { amountMax: round(max) } : {}), ...(first.unit ? { unit: first.unit } : {}) };
  }
  const kind = getUnit(first.unit)?.kind;
  if (kind !== 'mass' && kind !== 'volume') return undefined;
  const base = kind === 'mass' ? 'g' : 'ml';
  let amount = 0;
  let max = 0;
  for (const i of items) {
    const a = i.unit ? convertAmount(i.amount!, i.unit, base) : undefined;
    const m = i.unit ? convertAmount(i.amountMax ?? i.amount!, i.unit, base) : undefined;
    if (a === undefined || m === undefined) return undefined;
    amount += a;
    max += m;
  }
  const n = normalizeMetric({ amount: round(amount), ...(ranged ? { amountMax: round(max) } : {}), unit: base });
  return { amount: n.amount!, ...(n.amountMax !== undefined ? { amountMax: n.amountMax } : {}), unit: n.unit! };
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const PART_ORDER = new Map(buyAsParts.map((p, i) => [p.id, i]));
const PART_CONFIG = new Map(buyAsParts.map((p) => [p.id, p]));

function describe(
  parts: { item: ShoppingItem; b: ResolvedBuyAs }[],
  whole: number,
  organic: boolean,
  catalog: Pick<IngredientCatalog, 'get'>,
): ShoppingRowBuyAs {
  const byPart = new Map<string, { items: ShoppingItem[]; organic: boolean; ingredientId: string }>();
  for (const { item, b } of parts) {
    const e = byPart.get(b.part) ?? { items: [], organic: b.organic, ingredientId: item.ingredientId! };
    e.items.push(item);
    byPart.set(b.part, e);
  }
  const list = [...byPart.entries()].sort(
    ([a, ea], [b, eb]) =>
      // in an organic row the organic parts come first ("für Schale, 2 EL Saft")
      (organic ? Number(eb.organic) - Number(ea.organic) : 0) || (PART_ORDER.get(a) ?? 99) - (PART_ORDER.get(b) ?? 99),
  );
  return {
    organic,
    ...(whole > 0 ? { whole } : {}),
    parts: list.map(([part, e]) => {
      const cfg = PART_CONFIG.get(part);
      const sum = !cfg || cfg.showAmount ? sumAmounts(e.items) : undefined;
      return { part, label: cfg?.label ?? catalog.get(e.ingredientId)?.name ?? part, ...(sum ?? {}) };
    }),
  };
}

/** "Zitrone", "Zitronen", "Bio-Zitrone", "Bio-Limetten". */
export function productName(product: Ingredient, count: number, organic: boolean): string {
  const name = count === 1 ? product.name : (germanPlural(product) ?? product.name);
  return organic ? `${buyAsOrganicPrefix}${name}` : name;
}

interface Partition {
  key: string;
  checked: boolean;
  storeId?: string;
  /** organic part records */
  org: { item: ShoppingItem; b: ResolvedBuyAs }[];
  /** other part records */
  plain: { item: ShoppingItem; b: ResolvedBuyAs }[];
  bioWhole: ShoppingItem[];
  plainWhole: ShoppingItem[];
  /** first record of the partition in list order */
  first: number;
}

const partitionKey = (i: ShoppingItem) => `${i.checked ? 1 : 0}|${i.storeId ?? ''}`;
const wholePieces = (i: ShoppingItem) => i.amountMax ?? i.amount ?? 1;

/**
 * Rows for all records that are parts of a product, plus whole pieces of that product in the same
 * shop and state (decision 253). Per product, shop and open/ticked: the needed amounts per part are
 * summed over all recipes and divided by what one piece yields; the largest part decides, rounded
 * up at the end, whole pieces are added. Organic parts (zest) get their own row "Bio-…" right above
 * the other pieces; the juice the organic pieces yield counts across ticks and shops, so ticking or
 * moving one row does not change the other. Whole pieces with a weight ("500 g Zitronen") are left
 * out and stay a normal row.
 */
export function buyAsRows(items: readonly ShoppingItem[], catalog: Pick<IngredientCatalog, 'get'>): BuyAsBlocks {
  const blockOf = new Map<string, number>();
  const blocks: BuyAsRow[][] = [];
  const index = new Map(items.map((i, n) => [i.id, n] as const));
  // part records per product
  const byProduct = new Map<string, { item: ShoppingItem; b: ResolvedBuyAs }[]>();
  for (const item of items) {
    if (item.deleted) continue;
    const b = resolveBuyAs(item.ingredientId, catalog);
    if (!b) continue;
    const list = byProduct.get(b.product.id) ?? [];
    list.push({ item, b });
    byProduct.set(b.product.id, list);
  }
  for (const [productId, parts] of byProduct) {
    const product = parts[0]!.b.product;
    const partitions = new Map<string, Partition>();
    const partitionOf = (i: ShoppingItem) => {
      const key = partitionKey(i);
      let p = partitions.get(key);
      if (!p) {
        p = { key, checked: i.checked, ...(i.storeId ? { storeId: i.storeId } : {}), org: [], plain: [], bioWhole: [], plainWhole: [], first: index.get(i.id)! };
        partitions.set(key, p);
      }
      p.first = Math.min(p.first, index.get(i.id)!);
      return p;
    };
    for (const r of parts) (r.b.organic ? partitionOf(r.item).org : partitionOf(r.item).plain).push(r);
    for (const item of items) {
      if (item.deleted || item.ingredientId !== productId || !isCount(item.unit)) continue;
      const p = partitions.get(partitionKey(item));
      if (!p) continue; // no parts in this shop and state: a normal row
      (ORGANIC_RE.test(item.text) ? p.bioWhole : p.plainWhole).push(item);
      p.first = Math.min(p.first, index.get(item.id)!);
    }
    // open first, then in list order: there the juice of the organic pieces is used first
    const ordered = [...partitions.values()].sort((a, b) => Number(a.checked) - Number(b.checked) || a.first - b.first);
    const organicPieces = new Map(ordered.map((p) => [p.key, ceilPieces(maxOf(needs(p.org)))] as const));
    const totalOrganic = [...organicPieces.values()].reduce((s, n) => s + n, 0);
    // what the organic pieces yield beyond their own parts, per part
    const orgNeedTotal = new Map<string, number>();
    for (const p of ordered) for (const [part, n] of needs(p.org)) orgNeedTotal.set(part, (orgNeedTotal.get(part) ?? 0) + n);
    const spare = new Map<string, number>();
    const spareOf = (part: string) => spare.get(part) ?? Math.max(0, totalOrganic - (orgNeedTotal.get(part) ?? 0));
    const plainPieces = new Map<string, number>();
    for (const p of ordered) {
      let need = 0;
      for (const [part, n] of needs(p.plain)) {
        const use = Math.min(spareOf(part), n);
        spare.set(part, spareOf(part) - use);
        need = Math.max(need, n - use);
      }
      plainPieces.set(p.key, ceilPieces(need));
    }
    const makeRow = (p: Partition, organic: boolean, count: number, records: { item: ShoppingItem; b?: ResolvedBuyAs }[]): BuyAsRow => {
      const sorted = [...records].sort((a, b) => index.get(a.item.id)! - index.get(b.item.id)!);
      const first = sorted[0]!.item;
      const recipeIds: string[] = [];
      for (const { item } of sorted) for (const id of item.recipeIds ?? []) if (!recipeIds.includes(id)) recipeIds.push(id);
      const partRecords = sorted.filter((r): r is { item: ShoppingItem; b: ResolvedBuyAs } => !!r.b);
      const whole = sorted.filter((r) => !r.b).reduce((s, r) => s + wholePieces(r.item), 0);
      return {
        key: `buy:${productId}|${organic ? 'bio' : 'plain'}|${p.checked ? 1 : 0}|${p.storeId ?? ''}|${first.id}`,
        text: productName(product, count, organic),
        ingredientId: productId,
        amount: count,
        itemIds: sorted.map((r) => r.item.id),
        recipeIds,
        checked: p.checked,
        ...(first.addedBy ? { addedBy: first.addedBy } : {}),
        ...(p.storeId ? { storeId: p.storeId } : {}),
        buyAs: describe(partRecords, whole, organic, catalog),
      };
    };
    const counts = ordered.map((p) => {
      const bio = organicPieces.get(p.key)! + p.bioWhole.reduce((s, i) => s + wholePieces(i), 0);
      let plain = plainPieces.get(p.key)! + p.plainWhole.reduce((s, i) => s + wholePieces(i), 0);
      if (plain === 0 && p.plain.length && totalOrganic === 0) plain = 1;
      return { p, bio, plain };
    });
    // parts the organic pieces yield completely belong to the organic row ("1 Bio-Zitrone" for zest
    // and juice), of the same shop and state if there is one there
    const attached = new Map<string, Partition['plain']>();
    for (const { p, plain } of counts) {
      if (plain > 0 || !p.plain.length) continue;
      const target = counts.find((c) => c.p.key === p.key && c.bio > 0) ?? counts.find((c) => c.bio > 0);
      if (target) attached.set(target.p.key, [...(attached.get(target.p.key) ?? []), ...p.plain]);
    }
    const rowsOf: { bio?: BuyAsRow; plain?: BuyAsRow }[] = [];
    for (const { p, bio, plain } of counts) {
      const entry: { bio?: BuyAsRow; plain?: BuyAsRow } = {};
      if (bio > 0) entry.bio = makeRow(p, true, bio, [...p.org, ...p.bioWhole.map((item) => ({ item })), ...(attached.get(p.key) ?? [])]);
      if (plain > 0) entry.plain = makeRow(p, false, plain, [...p.plain, ...p.plainWhole.map((item) => ({ item }))]);
      rowsOf.push(entry);
    }
    // one block per product, in an order that does not depend on ticks (decision 256): shops by
    // their first record, in a shop the organic row first, then by first record
    const firstOf = (r: BuyAsRow) => Math.min(...r.itemIds.map((id) => index.get(id)!));
    const block = rowsOf.flatMap(({ bio, plain }) => [bio, plain].filter((r): r is BuyAsRow => !!r));
    if (!block.length) continue;
    const shopFirst = new Map<string, number>();
    for (const r of block) shopFirst.set(r.storeId ?? '', Math.min(shopFirst.get(r.storeId ?? '') ?? Infinity, firstOf(r)));
    block.sort(
      (a, b) =>
        shopFirst.get(a.storeId ?? '')! - shopFirst.get(b.storeId ?? '')! ||
        Number(!a.buyAs.organic) - Number(!b.buyAs.organic) ||
        firstOf(a) - firstOf(b),
    );
    const n = blocks.push(block) - 1;
    for (const r of block) for (const id of r.itemIds) blockOf.set(id, n);
  }
  return { blockOf, blocks };
}

/** Fields of "Einkaufen als" in the sheet "Zutat bearbeiten" (decision 253). */
export interface BuyAsForm {
  /** Product; undefined = "Wie im Rezept". */
  targetId?: string;
  /** "Ein Stück ergibt": amount and unit id; no amount = counts only. */
  amount?: number;
  unit?: string;
  organic: boolean;
}

/**
 * The value to store for the form: a `BuyAs`, or `false` for "Wie im Rezept" (switches a preset
 * off). The part of the previous setting is kept; a new setting uses the ingredient id as part.
 */
export function buyAsFromForm(ingredientId: string, prev: BuyAs | undefined, f: BuyAsForm): BuyAs | false {
  if (!f.targetId || f.targetId === ingredientId) return false;
  return {
    id: f.targetId,
    part: prev?.part ?? ingredientId,
    ...(f.amount !== undefined && f.amount > 0 ? { perPiece: { amount: f.amount, ...(f.unit ? { unit: f.unit } : {}) } } : {}),
    ...(f.organic ? { organic: true } : {}),
  };
}

/** Whether two settings mean the same (missing and `false` both = none). */
export function sameBuyAs(a: BuyAs | false | undefined, b: BuyAs | false | undefined): boolean {
  if (!a || !b) return !a && !b;
  return (
    a.id === b.id &&
    a.part === b.part &&
    !!a.organic === !!b.organic &&
    a.perPiece?.amount === b.perPiece?.amount &&
    (a.perPiece?.unit ?? '') === (b.perPiece?.unit ?? '')
  );
}
