import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MEAL_SLOTS, addDays, weekDays, weekStart, type MealSlot } from '@recip/shared';
import { t } from '../../../i18n';
import { Chip, IconButton } from '../../../ui';
import { dayChip, weekRange } from '../lib/labels';

export interface DayMeal {
  date: string;
  slot: MealSlot;
}

/** Day (with week arrows) and meal as chips, for "In den Wochenplan" and "Verschieben". */
export function DayMealPicker({ value, onChange, today }: { value: DayMeal; onChange: (v: DayMeal) => void; today: string }) {
  const [start, setStart] = useState(() => weekStart(value.date));
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="section-title mb-2">{t.mealPlan.day}</legend>
        <div className="mb-2 flex items-center gap-2">
          <IconButton icon={ChevronLeft} label={t.mealPlan.prevWeek} variant="secondary" onClick={() => setStart(addDays(start, -7))} />
          <span className="min-w-0 flex-1 text-center font-semibold tabular-nums">{weekRange(start)}</span>
          <IconButton icon={ChevronRight} label={t.mealPlan.nextWeek} variant="secondary" onClick={() => setStart(addDays(start, 7))} />
        </div>
        <div className="flex flex-wrap gap-2">
          {weekDays(start).map((d) => (
            <Chip key={d} active={d === value.date} onClick={() => onChange({ ...value, date: d })} className={d === today ? 'underline underline-offset-4' : undefined}>
              {dayChip(d)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="section-title mb-2">{t.mealPlan.meal}</legend>
        <div className="flex flex-wrap gap-2">
          {MEAL_SLOTS.map((s) => (
            <Chip key={s} active={s === value.slot} onClick={() => onChange({ ...value, slot: s })}>
              {t.mealPlan.slots[s]}
            </Chip>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
