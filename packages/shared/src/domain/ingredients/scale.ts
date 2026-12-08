import type { RecipeIngredient } from '../../models/recipe';
import { getUnit, normalizeMetric } from './units';

/** Rounds a scaled amount sensibly for its unit (0.5 not 0.4999, pieces to halves). */
export function roundAmount(value: number, unit?: string): number {
  const u = getUnit(unit);
  let step: number;
  if (u?.roundTo) step = u.roundTo;
  else if (unit === 'kg' || unit === 'l') step = 0.05;
  else if (!unit) step = 0.5;
  else if (value >= 500) step = 10;
  else if (value >= 50) step = 5;
  else if (value >= 10) step = 1;
  else if (value >= 1) step = 0.5;
  else step = 0.05;
  const r = Math.round(value / step) * step;
  if (r === 0 && value > 0) return step;
  return Number(r.toFixed(3));
}

/** Scales an ingredient from base servings to target servings. */
export function scaleIngredient(ing: RecipeIngredient, factor: number): RecipeIngredient {
  if (factor === 1 || ing.amount === undefined) return ing;
  const out: RecipeIngredient = { ...ing, amount: roundAmount(ing.amount * factor, ing.unit) };
  if (ing.amountMax !== undefined) out.amountMax = roundAmount(ing.amountMax * factor, ing.unit);
  return out;
}

const NICE: [number, string][] = [
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
  [1 / 3, '⅓'],
  [2 / 3, '⅔'],
];

/** German number formatting; pieces/spoons get fractions (1 ½), others decimals with comma. */
export function formatAmount(value: number, unit?: string): string {
  const u = getUnit(unit);
  const fractional = !unit || u?.kind === 'count' || u?.kind === 'other' || unit === 'EL' || unit === 'TL' || unit === 'Tasse';
  if (fractional) {
    const whole = Math.floor(value);
    const frac = value - whole;
    const nice = NICE.find(([f]) => Math.abs(f - frac) < 0.02);
    if (frac < 0.02) return String(whole);
    if (nice) return whole ? `${whole} ${nice[1]}` : nice[1];
  }
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: value < 10 ? 2 : 1 }).format(value);
}

/** "200 g", "1 ½ EL", "2–3 Stk.", "1,5 kg" (≥ 1000 g/ml switch to kg/l) */
export function formatQuantity(ing: Pick<RecipeIngredient, 'amount' | 'amountMax' | 'unit'>): string {
  if (ing.amount === undefined) return '';
  const q = normalizeMetric({ amount: ing.amount, ...(ing.amountMax !== undefined ? { amountMax: ing.amountMax } : {}), ...(ing.unit ? { unit: ing.unit } : {}) });
  const amount = q.amount ?? ing.amount;
  const u = getUnit(q.unit);
  const many = (q.amountMax ?? amount) > 1;
  const unitLabel = u ? (many ? u.label.many : u.label.one) : (q.unit ?? '');
  const num = q.amountMax !== undefined ? `${formatAmount(amount, q.unit)}–${formatAmount(q.amountMax, q.unit)}` : formatAmount(amount, q.unit);
  return unitLabel ? `${num} ${unitLabel}` : num;
}
