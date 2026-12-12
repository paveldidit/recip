import { useEffect, useMemo, useState } from 'react';
import type { Recipe } from '@recip/shared';
import { useNavigate } from 'react-router-dom';
import { plural, t } from '../../../i18n';
import { useCatalog, useIngredientNamer } from '../../../services/catalog';
import { addToShopping } from '../../../services/shopping';
import { Button, CheckCircle, Sheet, Toggle, toast } from '../../../ui';
import { displayIngredient, groupIngredients, scaleFactor } from '../lib/ingredient-display';
import { scaleIngredient } from '@recip/shared';

/** Choose ingredients (in the chosen servings) and put them on the shopping list. */
export function ShoppingSheet({ open, onClose, recipe, servings }: { open: boolean; onClose: () => void; recipe: Recipe; servings: number }) {
  const catalog = useCatalog();
  const namer = useIngredientNamer(recipe.language);
  const navigate = useNavigate();
  const [skipStaples, setSkipStaples] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const factor = scaleFactor(servings, recipe.servings);

  const staple = useMemo(
    () => recipe.ingredients.map((i) => !!(i.ingredientId && catalog?.get(i.ingredientId)?.isStaple)),
    [recipe.ingredients, catalog],
  );

  // (Re)initialise whenever the sheet opens or the catalog arrives.
  useEffect(() => {
    if (!open) return;
    setSelected(new Set(recipe.ingredients.map((_, i) => i).filter((i) => !(skipStaples && staple[i]))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, catalog]);

  const toggleStaples = (skip: boolean) => {
    setSkipStaples(skip);
    setSelected((s) => {
      const next = new Set(s);
      staple.forEach((isStaple, i) => {
        if (!isStaple) return;
        if (skip) next.delete(i);
        else next.add(i);
      });
      return next;
    });
  };

  const add = async () => {
    const entries = [...selected]
      .sort((a, b) => a - b)
      .map((i) => {
        const scaled = scaleIngredient(recipe.ingredients[i]!, factor);
        const d = displayIngredient(recipe.ingredients[i]!, factor, namer);
        return {
          text: d.name,
          recipeId: recipe.id,
          ...(scaled.ingredientId ? { ingredientId: scaled.ingredientId } : {}),
          ...(scaled.amount !== undefined ? { amount: scaled.amount } : {}),
          ...(scaled.amount !== undefined && scaled.amountMax !== undefined ? { amountMax: scaled.amountMax } : {}),
          ...(scaled.unit ? { unit: scaled.unit } : {}),
        };
      });
    if (entries.length === 0) return;
    await addToShopping(entries);
    onClose();
    toast(plural(t.recipes.shoppingAdded, entries.length), { action: { label: t.recipes.shoppingOpenList, onClick: () => navigate('/shopping') } });
  };

  const groups = groupIngredients(recipe.ingredients);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.recipes.shoppingTitle}
      footer={
        <Button block size="lg" className="mb-1" once disabled={selected.size === 0} onClick={() => void add()}>
          {plural(t.recipes.shoppingAdd, selected.size)}
        </Button>
      }
    >
      <p className="meta">{plural(t.recipes.shoppingServings, servings)}</p>
      <div className="flex items-center justify-between gap-2">
        <Toggle checked={skipStaples} onChange={toggleStaples} label={t.recipes.shoppingSkipStaples} description={t.recipes.shoppingSkipStaplesHint} />
      </div>
      <div className="mb-2 flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => setSelected(new Set(recipe.ingredients.map((_, i) => i)))}>
          {t.recipes.shoppingAll}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setSelected(new Set())}>
          {t.recipes.shoppingNone}
        </Button>
      </div>
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.group && <h3 className="meta mt-3 mb-1 font-bold tracking-wide uppercase">{g.group}</h3>}
          <ul className="divide-y divide-divider">
            {g.items.map(({ item, index }) => {
              const d = displayIngredient(item, factor, namer);
              const checked = selected.has(index);
              return (
                <li key={index}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    className="flex min-h-12 w-full items-center gap-3 text-left"
                    onClick={() =>
                      setSelected((s) => {
                        const next = new Set(s);
                        if (next.has(index)) next.delete(index);
                        else next.add(index);
                        return next;
                      })
                    }
                  >
                    <CheckCircle checked={checked} size={26} />
                    <span className="min-w-0 flex-1">{d.name}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{d.quantity}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </Sheet>
  );
}
