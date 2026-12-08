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

/** Rounds a converted metric value to a sensible kitchen step (1 below 20, 5 below 250, else 10). */
export function roundMetric(value: number, kind: 'mass' | 'volume' = 'mass'): number {
  if (kind === 'volume' && value >= 50) return Math.round(value / 10) * 10;
  if (value < 20) return Math.max(1, Math.round(value));
  if (value < 250) return Math.round(value / 5) * 5;
  return Math.round(value / 10) * 10;
}

/**
 * Converts imperial amounts to metric: oz/lb → g, cup/fl oz/pint/quart → ml. Cups of dry goods
 * use the ingredient density (g/ml) when known and become grams. Results are rounded to kitchen
 * steps (1 cup flour → 125 g, 1 cup → 240 ml, 8 oz → 225 g) and normalised (≥ 1000 g → kg).
 * Metric input is returned unchanged (tbsp/tsp already resolve to EL/TL via aliases).
 */
export function toMetric(
  value: MetricAmount,
  opts: { densityGPerMl?: number } = {},
): MetricAmount {
  const u = getUnit(value.unit);
  if (!u || u.metric || !u.factor) return value;
  const dens = u.kind === 'volume' ? opts.densityGPerMl : undefined;
  const conv = (x: number | undefined) => (x === undefined ? undefined : roundMetric(x * u.factor! * (dens ?? 1), u.kind === 'mass' || dens ? 'mass' : 'volume'));
  const out: MetricAmount = { unit: u.kind === 'mass' || dens ? 'g' : 'ml' };
  const amount = conv(value.amount);
  const amountMax = conv(value.amountMax);
  if (amount !== undefined) out.amount = amount;
  if (amountMax !== undefined) out.amountMax = amountMax;
  return normalizeMetric(out);
}

const trim = (x: number) => Number(x.toFixed(2));

/** g ≥ 1000 → kg, ml ≥ 1000 → l. Keeps spoons as they are. */
export function normalizeMetric(v: MetricAmount): MetricAmount {
  if (v.amount === undefined) return v;
  const big = (v.unit === 'g' || v.unit === 'ml') && v.amount >= 1000;
  if (!big) return v;
  const out: MetricAmount = { ...v, unit: v.unit === 'g' ? 'kg' : 'l', amount: trim(v.amount / 1000) };
  if (v.amountMax !== undefined) out.amountMax = trim(v.amountMax / 1000);
  return out;
}

/** Degrees Fahrenheit → Celsius, rounded to the nearest 5. */
export function fahrenheitToCelsius(f: number): number {
  const c = ((f - 32) * 5) / 9;
  // Oven temperatures to friendly 10-steps (400 °F → 200 °C, 350 °F → 180 °C), others to 5.
  const step = c >= 100 ? 10 : 5;
  return Math.round(c / step) * step;
}
