import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, PenLine, Plus, ShoppingBasket } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { MEAL_SLOTS, addDays, entryServings, planByDay, weekDays, weekStart, type MealPlanEntry, type Recipe } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { useMealPlan, usePlanRecipes, useToday } from '../../services/meal-plan';
import { Badge, Button, IconButton, Page, PageHeader, RecipeImage, cx } from '../../ui';
import { EntrySheet } from './components/EntrySheet';
import { RecipePickerSheet } from './components/RecipePickerSheet';
import { WeekShoppingSheet } from './components/WeekShoppingSheet';
import type { DayMeal } from './components/DayMealPicker';
import { dayLabel, weekRange } from './lib/labels';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Meal plan (feedback no. 9, decisions 264–266): Monday to Sunday below each other, each day with
 * breakfast, lunch and dinner. The shown week is in the address (`?week=`), so "Zurück" from a
 * recipe comes back to it.
 */
export default function MealPlanPage() {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const asked = params.get('week');
  const start = weekStart(asked && DATE_KEY.test(asked) ? asked : today);
  const current = weekStart(today);
  const days = useMemo(() => weekDays(start), [start]);
  const entries = useMealPlan(days[0]!, days[6]!);
  const recipes = usePlanRecipes();
  const plan = useMemo(() => planByDay(entries ?? [], days), [entries, days]);
  const allRecipes = useMemo(() => (recipes ? [...recipes.values()] : undefined), [recipes]);

  const [picking, setPicking] = useState<DayMeal | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [shopping, setShopping] = useState(false);
  const openEntry = entries?.find((e) => e.id === openId) ?? null;

  const goWeek = (week: string) => setParams(week === current ? {} : { week }, { replace: true });
  const plannedFromToday = (entries ?? []).some((e) => e.date >= today && e.recipeId && recipes?.has(e.recipeId));

  return (
    <Page>
      <PageHeader title={t.mealPlan.title} />
      <div className="flex items-center gap-2">
        <IconButton icon={ChevronLeft} label={t.mealPlan.prevWeek} variant="secondary" onClick={() => goWeek(addDays(start, -7))} />
        <div className="min-w-0 flex-1 text-center">
          <p className="font-semibold tabular-nums">{weekRange(start)}</p>
          {start === current && <p className="meta">{t.mealPlan.thisWeek}</p>}
        </div>
        <IconButton icon={ChevronRight} label={t.mealPlan.nextWeek} variant="secondary" onClick={() => goWeek(addDays(start, 7))} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {start !== current && (
          <Button variant="secondary" className="flex-1" onClick={() => goWeek(current)}>
            {t.mealPlan.thisWeek}
          </Button>
        )}
        <Button variant="secondary" icon={ShoppingBasket} className="flex-1" disabled={!plannedFromToday} onClick={() => setShopping(true)}>
          {t.mealPlan.shoppingButton}
        </Button>
      </div>

      <div className="mt-4 space-y-3">
        {days.map((day) => {
          const isToday = day === today;
          const meals = plan.get(day)!;
          return (
            <section
              key={day}
              aria-labelledby={`day-${day}`}
              aria-current={isToday ? 'date' : undefined}
              className={cx('rounded-card px-[12px] py-[8px]', isToday ? 'bg-accent-soft ring-2 ring-accent' : 'bg-surface', day < today && 'opacity-80')}
            >
              <h2 id={`day-${day}`} className="section-title flex flex-wrap items-center gap-2 py-1">
                {dayLabel(day)}
                {isToday && <Badge>{t.mealPlan.today}</Badge>}
              </h2>
              {MEAL_SLOTS.map((slot) => {
                const label = t.mealPlan.slots[slot];
                return (
                  <div key={slot} role="group" aria-label={fmt(t.mealPlan.slotOfDay, { slot: label, day: dayLabel(day) })}>
                    <div className="flex items-center gap-2">
                      <h3 className="meta min-w-0 flex-1 font-semibold">{label}</h3>
                      <IconButton
                        icon={Plus}
                        label={fmt(t.mealPlan.addTo, { slot: label, day: dayLabel(day) })}
                        onClick={() => setPicking({ date: day, slot })}
                      />
                    </div>
                    {meals[slot].length > 0 && (
                      <ul className="pb-1">
                        {meals[slot].map((e) => (
                          <li key={e.id}>
                            <EntryRow entry={e} recipe={e.recipeId ? recipes?.get(e.recipeId) : undefined} onOpen={() => setOpenId(e.id)} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>

      <RecipePickerSheet target={picking} onClose={() => setPicking(null)} recipes={allRecipes} />
      <EntrySheet
        entry={openEntry}
        recipe={openEntry?.recipeId ? recipes?.get(openEntry.recipeId) : undefined}
        onClose={() => setOpenId(null)}
        today={today}
      />
      {recipes && <WeekShoppingSheet open={shopping} onClose={() => setShopping(false)} entries={entries ?? []} recipes={recipes} today={today} />}
    </Page>
  );
}

function EntryRow({ entry, recipe, onOpen }: { entry: MealPlanEntry; recipe: Recipe | undefined; onOpen: () => void }) {
  const gone = !!entry.recipeId && !recipe;
  return (
    <button type="button" className="flex min-h-12 w-full items-center gap-3 rounded-control py-1 text-left active:bg-bg" onClick={onOpen}>
      {recipe ? (
        <RecipeImage recipe={recipe} className="h-[40px] w-[40px] shrink-0" />
      ) : (
        <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-image bg-bg text-muted">
          <PenLine size={18} aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cx('block font-semibold break-words', gone && 'text-muted')}>{recipe?.title ?? entry.text ?? t.mealPlan.recipeGone}</span>
        <span className="meta block">{recipe ? plural(t.common.servings, entryServings(entry, recipe)) : gone ? '' : t.mealPlan.withoutRecipe}</span>
      </span>
    </button>
  );
}
