import { units, type UnitConfig } from '../../../config/units';

const aliasIndex = new Map<string, UnitConfig>();
for (const u of units) {
  aliasIndex.set(u.id.toLowerCase(), u);
  for (const a of u.aliases) aliasIndex.set(a.toLowerCase(), u);
}

export function getUnit(id: string | undefined): UnitConfig | undefined {
  if (!id) return undefined;
  return units.find((u) => u.id === id) ?? aliasIndex.get(id.toLowerCase());
}

/** Resolves a unit token ("Esslöffel", "tbsp", "g") to its config, or undefined. */
export function findUnit(token: string): UnitConfig | undefined {
  return aliasIndex.get(token.toLowerCase().trim());
}

/** All aliases, longest first (for building parser regexes). */
export function allUnitAliases(): string[] {
  return [...aliasIndex.keys()].sort((a, b) => b.length - a.length);
}

/** Whether two units can be summed (same kind with factor). */
export function unitsCompatible(a: string | undefined, b: string | undefined): boolean {
  if (a === b) return true;
  const ua = getUnit(a);
  const ub = getUnit(b);
  if (!ua || !ub) return false;
  if (ua.kind === 'other' || ub.kind === 'other') return ua.id === ub.id;
  if (ua.kind === 'count' || ub.kind === 'count') return ua.id === ub.id;
  return ua.kind === ub.kind && ua.factor !== undefined && ub.factor !== undefined;
}

/** Converts amount between compatible units. */
export function convertAmount(amount: number, from: string, to: string): number | undefined {
  if (from === to) return amount;
  const uf = getUnit(from);
  const ut = getUnit(to);
  if (!uf?.factor || !ut?.factor || uf.kind !== ut.kind) return undefined;
  return (amount * uf.factor) / ut.factor;
}

export interface MetricAmount {
  amount?: number;
  amountMax?: number;
  unit?: string;
}

/**
 * Converts imperial amounts to metric. Dry goods in cups use the ingredient
 * density (g/ml) when known, otherwise ml. Metric input is returned unchanged.
 */
export function toMetric(
  value: MetricAmount,
  opts: { densityGPerMl?: number } = {},
): MetricAmount {
  const u = getUnit(value.unit);
  if (!u || u.metric || !u.factor) return value;
  const conv = (x: number | undefined) => (x === undefined ? undefined : x * u.factor!);
  let amount = conv(value.amount);
  let amountMax = conv(value.amountMax);
  let unit: string;
  if (u.kind === 'mass') {
    unit = 'g';
  } else if (opts.densityGPerMl) {
    amount = amount === undefined ? undefined : amount * opts.densityGPerMl;
    amountMax = amountMax === undefined ? undefined : amountMax * opts.densityGPerMl;
    unit = 'g';
  } else {
    unit = 'ml';
  }
  const out: MetricAmount = { unit };
  if (amount !== undefined) out.amount = amount;
  if (amountMax !== undefined) out.amountMax = amountMax;
  return normalizeMetric(out);
}

/** g ≥ 1000 → kg, ml ≥ 1000 → l. Keeps spoons as they are. */
export function normalizeMetric(v: MetricAmount): MetricAmount {
  if (v.amount === undefined) return v;
  if (v.unit === 'g' && v.amount >= 1000) {
    return { ...v, unit: 'kg', amount: v.amount / 1000, ...(v.amountMax !== undefined ? { amountMax: v.amountMax / 1000 } : {}) };
  }
  if (v.unit === 'ml' && v.amount >= 1000) {
    return { ...v, unit: 'l', amount: v.amount / 1000, ...(v.amountMax !== undefined ? { amountMax: v.amountMax / 1000 } : {}) };
  }
  return v;
}
