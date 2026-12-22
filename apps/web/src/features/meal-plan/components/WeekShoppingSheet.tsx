import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { entryServings, slotOf, sortPlanEntries, type MealPlanEntry, type Recipe } from '@recip/shared';
import { plural, t } from '../../../i18n';
import { addPlanToShopping } from '../../../services/meal-plan';
import { Button, CheckCircle, Sheet, Toggle, toast } from '../../../ui';
import { slotOfDay } from '../lib/labels';

/**
 * "Woche auf die Einkaufsliste" (decision 266): the planned recipes of the shown week from today on,
 * each with a tick. Entries already put on the list are not ticked and say so.
 */
export function WeekShoppingSheet({
  open,
  onClose,
  entries,
  recipes,
  today,
}: {
  open: boolean;
  onClose: () => void;
  entries: MealPlanEntry[];
  recipes: Map<string, Recipe>;
  today: string;
}) {
  const navigate = useNavigate();
  const rows = useMemo(
    () => sortPlanEntries(entries.filter((e) => e.date >= today && e.recipeId && recipes.has(e.recipeId))),
    [entries, recipes, today],
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [skipStaples, setSkipStaples] = useState(true);

  useEffect(() => {
    if (!open) return;
    setSelected(new Set(rows.filter((e) => !e.shoppingAddedAt).map((e) => e.id)));
    // only when the sheet opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const add = async () => {
    const n = await addPlanToShopping([...selected], { skipStaples });
    onClose();
    if (n === 0) toast(t.mealPlan.shoppingNothing);
    else toast(plural(t.recipes.shoppingAdded, n), { action: { label: t.recipes.shoppingOpenList, onClick: () => navigate('/shopping') } });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.mealPlan.shoppingTitle}
      footer={
        rows.length > 0 ? (
          <Button block size="lg" className="mb-1" once disabled={selected.size === 0} onClick={() => void add()}>
            {plural(t.mealPlan.shoppingAdd, selected.size)}
          </Button>
        ) : undefined
      }
    >
      {rows.length === 0 ? (
        <p className="meta pb-4">{t.mealPlan.shoppingNone}</p>
      ) : (
        <>
          <p className="meta">{t.mealPlan.shoppingIntro}</p>
          <Toggle checked={skipStaples} onChange={setSkipStaples} label={t.recipes.shoppingSkipStaples} />
          <ul className="divide-y divide-divider">
            {rows.map((e) => {
              const recipe = recipes.get(e.recipeId!)!;
              const checked = selected.has(e.id);
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    className="flex min-h-14 w-full items-center gap-3 py-1.5 text-left"
                    onClick={() =>
                      setSelected((s) => {
                        const next = new Set(s);
                        if (next.has(e.id)) next.delete(e.id);
                        else next.add(e.id);
                        return next;
                      })
                    }
                  >
                    <CheckCircle checked={checked} size={26} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{recipe.title}</span>
                      <span className="meta block">
                        {slotOfDay(slotOf(e), e.date)} · {plural(t.common.servings, entryServings(e, recipe))}
                      </span>
                      {e.shoppingAddedAt && <span className="meta block text-accent-strong">{t.mealPlan.shoppingAlready}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
