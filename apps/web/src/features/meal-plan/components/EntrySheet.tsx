import { useState } from 'react';
import { ArrowRightLeft, BookOpen, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { entryServings, slotOf, type MealPlanEntry, type Recipe } from '@recip/shared';
import { fmt, plural, t } from '../../../i18n';
import { movePlanEntry, removePlanEntry, restorePlanEntry, setPlanServings } from '../../../services/meal-plan';
import { Button, Sheet, Stepper, toast } from '../../../ui';
import { DayMealPicker, type DayMeal } from './DayMealPicker';
import { slotOfDay } from '../lib/labels';

/**
 * Tap on a planned dish (decision 265): open the recipe, change servings, move it to another
 * day or meal, or delete it (with "Rückgängig").
 */
export function EntrySheet({ entry, recipe, onClose, today }: { entry: MealPlanEntry | null; recipe: Recipe | undefined; onClose: () => void; today: string }) {
  const [moving, setMoving] = useState<DayMeal | null>(null);
  const close = () => {
    setMoving(null);
    onClose();
  };
  const title = entry ? (recipe?.title ?? entry.text ?? t.mealPlan.recipeGone) : '';

  const remove = async () => {
    if (!entry) return;
    const id = entry.id;
    await removePlanEntry(id);
    close();
    toast(t.mealPlan.removed, { durationMs: 8000, action: { label: t.common.undo, onClick: () => void restorePlanEntry(id) } });
  };
  const move = async () => {
    if (!entry || !moving) return;
    await movePlanEntry(entry.id, moving.date, moving.slot);
    close();
    toast(fmt(t.mealPlan.moved, { where: slotOfDay(moving.slot, moving.date) }));
  };

  return (
    <Sheet
      open={!!entry}
      onClose={close}
      title={moving ? t.mealPlan.moveTitle : title}
      footer={
        moving ? (
          <div className="mb-1 flex flex-wrap gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setMoving(null)}>
              {t.common.cancel}
            </Button>
            <Button className="flex-1" once onClick={() => void move()}>
              {t.mealPlan.moveConfirm}
            </Button>
          </div>
        ) : undefined
      }
    >
      {entry && moving && <DayMealPicker value={moving} onChange={setMoving} today={today} />}
      {entry && !moving && (
        <div className="flex flex-col gap-3 pb-4">
          <p className="meta">{slotOfDay(slotOf(entry), entry.date)}</p>
          {recipe && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="section-title">{t.mealPlan.servings}</h3>
              <Stepper
                label={t.mealPlan.servings}
                value={entryServings(entry, recipe)}
                onChange={(n) => void setPlanServings(entry.id, n)}
                format={(n) => plural(t.common.servings, n)}
              />
            </div>
          )}
          {recipe && (
            <Link
              to={`/recipes/${recipe.id}`}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-control bg-surface px-4 font-semibold"
            >
              <BookOpen size={20} aria-hidden />
              {t.mealPlan.openRecipe}
            </Link>
          )}
          <Button variant="secondary" size="lg" icon={ArrowRightLeft} onClick={() => setMoving({ date: entry.date, slot: slotOf(entry) })}>
            {t.mealPlan.move}
          </Button>
          <Button variant="danger" size="lg" icon={Trash2} once onClick={() => void remove()}>
            {t.common.delete}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
