import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { suggestedSlot, weekStart } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { addPlanEntry, useToday } from '../../services/meal-plan';
import { Button, Sheet, Stepper, toast } from '../../ui';
import { DayMealPicker, type DayMeal } from './components/DayMealPicker';
import { slotOfDay } from './lib/labels';

/** "In den Wochenplan" from the recipe page (decision 265): day, meal and servings. */
export function AddToPlanSheet({ open, onClose, recipeId, servings: initialServings }: { open: boolean; onClose: () => void; recipeId: string; servings: number }) {
  const navigate = useNavigate();
  const today = useToday();
  const [where, setWhere] = useState<DayMeal>({ date: today, slot: suggestedSlot(new Date()) });
  const [servings, setServings] = useState(initialServings);

  useEffect(() => {
    if (!open) return;
    setWhere({ date: today, slot: suggestedSlot(new Date()) });
    setServings(initialServings);
    // only when the sheet opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const add = async () => {
    await addPlanEntry({ ...where, recipeId, servings });
    onClose();
    toast(fmt(t.mealPlan.added, { where: slotOfDay(where.slot, where.date) }), {
      action: { label: t.mealPlan.openPlan, onClick: () => navigate(`/plan?week=${weekStart(where.date)}`) },
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.mealPlan.addFromRecipe}
      footer={
        <Button block size="lg" className="mb-1" once onClick={() => void add()}>
          {t.mealPlan.addConfirm}
        </Button>
      }
    >
      <DayMealPicker value={where} onChange={setWhere} today={today} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="section-title">{t.mealPlan.servings}</h3>
        <Stepper label={t.mealPlan.servings} value={servings} onChange={setServings} format={(n) => plural(t.common.servings, n)} />
      </div>
    </Sheet>
  );
}
