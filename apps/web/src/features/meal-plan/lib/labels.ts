import { addDays, parseDateKey, type MealSlot } from '@recip/shared';
import { fmt, t } from '../../../i18n';

/** "22.12." */
export function shortDate(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}

function weekdayIndex(key: string): number {
  return (parseDateKey(key).getDay() + 6) % 7;
}

/** "Dienstag, 22.12." */
export function dayLabel(key: string): string {
  return fmt(t.mealPlan.dayLabel, { weekday: t.mealPlan.weekdays[weekdayIndex(key)] ?? '', date: shortDate(key) });
}

/** "Di 22.12." for chips. */
export function dayChip(key: string): string {
  return `${t.mealPlan.weekdaysShort[weekdayIndex(key)] ?? ''} ${shortDate(key)}`;
}

/** "21.12. – 27.12." */
export function weekRange(start: string): string {
  return fmt(t.mealPlan.weekRange, { from: shortDate(start), to: shortDate(addDays(start, 6)) });
}

/** "Mittagessen, Dienstag, 22.12." */
export function slotOfDay(slot: MealSlot, date: string): string {
  return fmt(t.mealPlan.slotOfDay, { slot: t.mealPlan.slots[slot], day: dayLabel(date) });
}
