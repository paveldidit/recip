import { useMemo, useState } from 'react';
import { PenLine } from 'lucide-react';
import type { Recipe } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { addPlanEntry } from '../../../services/meal-plan';
import { searchRecipeIds, useSearchIndex } from '../../../services/search';
import { RecipeImage, SearchField, Sheet } from '../../../ui';
import type { DayMeal } from './DayMealPicker';
import { slotOfDay } from '../lib/labels';

/** Without a search, at most this many recipes are listed (the search finds the rest). */
const LIST_LIMIT = 60;

/**
 * Plus button of a meal (decision 265): search a recipe, or type a short text ("Reste") and
 * add it without a recipe. A tap adds the entry and closes the sheet.
 */
export function RecipePickerSheet({ target, onClose, recipes }: { target: DayMeal | null; onClose: () => void; recipes: Recipe[] | undefined }) {
  const [query, setQuery] = useState('');
  const choosable = useMemo(() => recipes?.filter((r) => !r.inbox).sort((a, b) => a.title.localeCompare(b.title, 'de')), [recipes]);
  const index = useSearchIndex(choosable);
  const hits = useMemo(() => {
    if (!choosable) return [];
    const ids = index ? searchRecipeIds(index, query) : undefined;
    if (!ids) return choosable;
    const byId = new Map(choosable.map((r) => [r.id, r] as const));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }, [choosable, index, query]);
  const text = query.trim();

  const close = () => {
    setQuery('');
    onClose();
  };
  const add = async (input: { recipeId: string } | { text: string }) => {
    if (!target) return;
    await addPlanEntry({ ...target, ...input });
    close();
  };

  return (
    <Sheet open={!!target} onClose={close} title={target ? slotOfDay(target.slot, target.date) : ''}>
      <div className="sticky top-0 z-10 bg-bg pb-2">
        <SearchField value={query} onChange={setQuery} placeholder={t.mealPlan.pickSearch} />
      </div>
      {text ? (
        <button
          type="button"
          className="flex min-h-12 w-full items-center gap-3 rounded-control py-1.5 text-left font-semibold text-accent-strong"
          onClick={() => void add({ text })}
        >
          <span className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-image bg-accent-soft">
            <PenLine size={20} aria-hidden />
          </span>
          <span className="min-w-0 flex-1 break-words">{fmt(t.mealPlan.pickAsText, { text })}</span>
        </button>
      ) : (
        <p className="meta mb-2">{t.mealPlan.pickHint}</p>
      )}
      {choosable && choosable.length === 0 && <p className="meta py-2">{t.mealPlan.noRecipes}</p>}
      {choosable && choosable.length > 0 && hits.length === 0 && <p className="meta py-2">{t.mealPlan.pickNone}</p>}
      <ul className="divide-y divide-divider">
        {hits.slice(0, LIST_LIMIT).map((r) => (
          <li key={r.id}>
            <button type="button" className="flex min-h-14 w-full items-center gap-3 py-1.5 text-left" onClick={() => void add({ recipeId: r.id })}>
              <RecipeImage recipe={r} className="h-[44px] w-[44px] shrink-0" />
              <span className="min-w-0 flex-1 font-semibold break-words">{r.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {hits.length > LIST_LIMIT && <p className="meta py-2">{t.mealPlan.pickMore}</p>}
    </Sheet>
  );
}
