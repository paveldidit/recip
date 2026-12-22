import type { Recipe, RecipeIngredient } from '../../models/recipe';
import { MEAL_SLOTS, type MealPlanEntry, type MealSlot } from '../../models/user-data';
import { scaleIngredient } from '../ingredients/scale';

/** Local calendar day as `YYYY-MM-DD` (not UTC: just after midnight it is already the next day here). */
export function toDateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** `YYYY-MM-DD` → local noon of that day (noon keeps day arithmetic clear of daylight saving changes). */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
}

export function addDays(key: string, n: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

/** Monday of the week the day belongs to (weeks start on Monday). */
export function weekStart(key: string): string {
  const d = parseDateKey(key);
  const fromMonday = (d.getDay() + 6) % 7;
  return addDays(key, -fromMonday);
}

/** The seven days of the week starting at `start` (a Monday). */
export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Slot of an entry; a missing or unknown value (a newer app version) is shown under dinner. */
export function slotOf(entry: Pick<MealPlanEntry, 'slot'>): MealSlot {
  return (MEAL_SLOTS as readonly string[]).includes(entry.slot ?? '') ? (entry.slot as MealSlot) : 'dinner';
}

/** Meal to suggest when planning from a recipe for today: the next one by the clock. */
export function suggestedSlot(now: Date): MealSlot {
  const h = now.getHours();
  return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : 'dinner';
}

function byOrder(a: MealPlanEntry, b: MealPlanEntry): number {
  const oa = a.order ?? 0;
  const ob = b.order ?? 0;
  if (oa !== ob) return oa - ob;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export type DayPlan = Record<MealSlot, MealPlanEntry[]>;

/** Entries of the given days, per day and meal, each meal in the order the entries were added. */
export function planByDay(entries: readonly MealPlanEntry[], days: readonly string[]): Map<string, DayPlan> {
  const out = new Map<string, DayPlan>(days.map((d) => [d, { breakfast: [], lunch: [], dinner: [] }]));
  for (const e of entries) {
    if (e.deleted) continue;
    out.get(e.date)?.[slotOf(e)].push(e);
  }
  for (const day of out.values()) for (const slot of MEAL_SLOTS) day[slot].sort(byOrder);
  return out;
}

/** Entries in the order of the plan: day, meal, order. */
export function sortPlanEntries(entries: readonly MealPlanEntry[]): MealPlanEntry[] {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const sa = MEAL_SLOTS.indexOf(slotOf(a));
    const sb = MEAL_SLOTS.indexOf(slotOf(b));
    return sa !== sb ? sa - sb : byOrder(a, b);
  });
}

/** Servings of a plan entry: its own or the recipe's. */
export function entryServings(entry: Pick<MealPlanEntry, 'servings'>, recipe: Pick<Recipe, 'servings'>): number {
  return entry.servings && entry.servings > 0 ? entry.servings : recipe.servings;
}

/** One shopping line from a planned recipe (same fields as the recipe's own shopping sheet). */
export interface PlanShoppingLine {
  text: string;
  recipeId: string;
  ingredientId?: string;
  amount?: number;
  amountMax?: number;
  unit?: string;
}

/**
 * Shopping lines for planned entries (decision 266): every ingredient of every planned recipe,
 * scaled to the entry's servings, in the order of the plan and of the recipe. Text entries and
 * entries whose recipe is gone give nothing. `skip` leaves out staples like salt, `name` gives the
 * displayed name. Equal ingredients stay separate lines; the shopping list combines them when shown.
 */
export function shoppingFromPlan(
  entries: readonly MealPlanEntry[],
  recipes: ReadonlyMap<string, Recipe>,
  opts: { name: (ing: RecipeIngredient, recipe: Recipe) => string; skip?: (ing: RecipeIngredient) => boolean },
): PlanShoppingLine[] {
  const out: PlanShoppingLine[] = [];
  for (const entry of sortPlanEntries(entries)) {
    const recipe = entry.recipeId ? recipes.get(entry.recipeId) : undefined;
    if (!recipe || entry.deleted) continue;
    const factor = recipe.servings > 0 ? entryServings(entry, recipe) / recipe.servings : 1;
    for (const ing of recipe.ingredients) {
      if (opts.skip?.(ing)) continue;
      const scaled = scaleIngredient(ing, factor);
      out.push({
        text: opts.name(ing, recipe),
        recipeId: recipe.id,
        ...(scaled.ingredientId ? { ingredientId: scaled.ingredientId } : {}),
        ...(scaled.amount !== undefined ? { amount: scaled.amount } : {}),
        ...(scaled.amount !== undefined && scaled.amountMax !== undefined ? { amountMax: scaled.amountMax } : {}),
        ...(scaled.unit ? { unit: scaled.unit } : {}),
      });
    }
  }
  return out;
}
