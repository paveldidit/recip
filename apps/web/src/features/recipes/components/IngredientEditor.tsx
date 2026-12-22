import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
import { ingredientCategories, diets, type Diet, type Ingredient, type IngredientCatalog, type Language, type RecipeIngredient } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { createIngredient, getCatalog, learnSynonym } from '../../../services/catalog';
import { Button, CatalogIngredientSheet, Sheet, TextField, Toggle, cx, dismissToast, toast } from '../../../ui';
import { Select } from '../../../ui/Select';
import { displayIngredient, groupIngredients } from '../lib/ingredient-display';
import { exactCatalogId } from '../lib/ingredient-rows';
import { longWords } from '../lib/long-words';
import { GuessedMark } from './GuessedMark';

/** What was chosen in the AssignSheet. */
export interface AssignPick {
  id: string;
  label: string;
  /** A new catalog ingredient was created (it already has the line name as synonym where needed). */
  created: boolean;
  /** The created ingredient is named differently from the line ("Currypaste" for "rote Currypaste"). */
  renamed: boolean;
}

/**
 * Stores what a pick means for the catalog (decision 230): the name is learned as a synonym like
 * "Zuordnen" did before (decision 200) – unless it is already exactly a catalog name, where a synonym
 * would change nothing and the assignment holds only for the recipe. Returns the toast text.
 */
export async function storePick(name: string, pick: AssignPick, catalog: IngredientCatalog): Promise<string> {
  if (pick.created) return fmt(pick.renamed ? t.recipes.assignCreatedAs : t.recipes.assignLearned, { name, target: pick.label });
  const exact = exactCatalogId(name, catalog);
  if (exact && exact !== pick.id) return fmt(t.recipes.ingredientMatchedRecipeOnly, { name, target: pick.label });
  if (!exact) await learnSynonym(pick.id, name);
  return fmt(t.recipes.assignLearned, { name, target: pick.label });
}

/** A toast after assigning with "Im Katalog bearbeiten" (decision 202); `sheet` goes away with the caller. */
export function useAssignedToast() {
  const [editing, setEditing] = useState<Ingredient>();
  const toastId = useRef<number>(undefined);
  useEffect(() => () => {
    if (toastId.current !== undefined) dismissToast(toastId.current);
  }, []);
  const show = (id: string, message: string) => {
    if (toastId.current !== undefined) dismissToast(toastId.current);
    toastId.current = toast(message, {
      durationMs: 8000,
      action: {
        label: t.recipes.assignEditInCatalog,
        onClick: () => void getCatalog().then((c) => setEditing(c.get(id))),
      },
    });
  };
  const sheet = editing ? <CatalogIngredientSheet key={editing.id} ingredient={editing} onClose={() => setEditing(undefined)} /> : null;
  return { show, sheet };
}

/** Live preview of the parsed ingredients with match status; unmatched ones can be assigned. */
export function IngredientPreview({
  ingredients,
  catalog,
  language,
  onManual,
}: {
  ingredients: RecipeIngredient[];
  catalog: IngredientCatalog;
  language: Language;
  /** The line `raw` was assigned by hand to catalog ingredient `id` (kept for this recipe, decision 230). */
  onManual: (raw: string, id: string) => void;
}) {
  const [assign, setAssign] = useState<{ name: string; raw: string } | null>(null);
  const assigned = useAssignedToast();
  const unmatched = ingredients.filter((i) => !i.ingredientId && !i.optional).length;
  const groups = groupIngredients(ingredients);
  const picked = async (name: string, raw: string, pick: AssignPick) => {
    onManual(raw, pick.id);
    assigned.show(pick.id, await storePick(name, pick, catalog));
  };

  return (
    <div className="mt-3">
      <h3 className="meta mb-2 font-bold tracking-wide uppercase">{t.recipes.preview}</h3>
      {ingredients.length === 0 && <p className="meta">{t.recipes.previewEmpty}</p>}
      {unmatched > 0 && (
        <div className="mb-3 rounded-card bg-warning-soft p-3 text-warning" role="status">
          <p className="font-bold">{unmatched === 1 ? t.recipes.unmatchedOne : fmt(t.recipes.unmatchedTitle, { n: unmatched })}</p>
          <p className="mt-0.5 text-sm">{t.recipes.unmatchedHint}</p>
        </div>
      )}
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.group && <h4 className="meta mt-3 mb-1 font-bold">{g.group}</h4>}
          <ul className="@container space-y-1.5">
            {g.items.map(({ item, index }) => {
              const d = displayIngredient(item);
              const ok = !!item.ingredientId;
              const catName = ok ? catalog.get(item.ingredientId!)?.name : undefined;
              return (
                <li key={index} className={cx('flex min-h-12 items-center gap-2 rounded-control px-3 py-1.5', ok ? 'bg-surface' : 'bg-warning-soft')}>
                  <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', ok ? 'bg-accent-soft text-accent-strong' : 'text-warning')}>
                    {ok ? <Check size={15} strokeWidth={3} aria-label={t.recipes.matchOk} /> : <AlertTriangle size={18} aria-label={t.recipes.matchMissing} />}
                  </span>
                  <span className={cx('min-w-0 flex-1 text-[0.95rem]', longWords)}>
                    <span className="font-bold tabular-nums">{d.quantity}</span> <span lang={language}>{d.name}</span>
                    {d.guessed && <GuessedMark />}
                    {d.note && <span lang={language} className="text-muted">, {d.note}</span>}
                    {catName && catName.toLowerCase() !== d.name.toLowerCase() && <span className="meta block">→ {catName}</span>}
                  </span>
                  {!ok && (
                    <Button size="sm" variant="secondary" className="min-h-11" onClick={() => setAssign({ name: item.name ?? item.raw, raw: item.raw })}>
                      {t.recipes.assign}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {assign && <AssignSheet name={assign.name} catalog={catalog} onPick={(p) => void picked(assign.name, assign.raw, p)} onClose={() => setAssign(null)} />}
      {assigned.sheet}
    </div>
  );
}

/**
 * Pick the catalog ingredient for free text, or create a new ingredient (the line name becomes its
 * synonym). What an existing pick means for the catalog is up to the caller (`storePick`).
 */
export function AssignSheet({
  name,
  catalog,
  onPick,
  onClose,
}: {
  name: string;
  catalog: IngredientCatalog;
  onPick: (pick: AssignPick) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState(name);
  const [creating, setCreating] = useState(false);
  const [category, setCategory] = useState('other');
  const [diet, setDiet] = useState<Diet>('vegan');
  const [staple, setStaple] = useState(false);
  const results = useMemo(() => catalog.search(q, 8), [catalog, q]);
  // F14: a new ingredient is named after the search ("Currypaste"), not the line ("rote Currypaste")
  const newName = q.trim() || name;
  const differs = newName.toLowerCase() !== name.trim().toLowerCase();

  const assignTo = (id: string, label: string) => {
    onPick({ id, label, created: false, renamed: false });
    onClose();
  };
  const create = async () => {
    // the line's name stays findable as a synonym of the new ingredient
    const id = await createIngredient({ name: newName, category, diet, isStaple: staple, synonyms: differs ? [name.trim()] : [] });
    onPick({ id, label: newName, created: true, renamed: differs });
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={t.recipes.assignTitle}>
      <p className="mb-3 font-semibold">{fmt(t.recipes.assignFor, { name })}</p>
      {!creating ? (
        <>
          <TextField label={t.recipes.assignSearch} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <ul className="mt-2 divide-y divide-divider">
            {results.map((i) => (
              <li key={i.id}>
                <button type="button" className="flex min-h-12 w-full items-center justify-between text-left font-semibold" onClick={() => assignTo(i.id, i.name)}>
                  {i.name}
                  <span className="meta font-normal">{ingredientCategories.find((c) => c.id === i.category)?.label}</span>
                </button>
              </li>
            ))}
            {q.trim() && results.length === 0 && <li className="py-3 text-muted">{t.recipes.assignNone}</li>}
          </ul>
          {/* less prominent than the matches above: creating too quickly made duplicates (section 3) */}
          <div className="mt-4 mb-2 border-t border-divider pt-3">
            <Button variant="ghost" size="sm" icon={Plus} onClick={() => setCreating(true)}>
              {fmt(t.recipes.assignCreate, { name: newName })}
            </Button>
            <p className="meta mt-1">{t.recipes.assignCreateHint}</p>
          </div>
        </>
      ) : (
        <div className="space-y-4 pb-2">
          <p>
            {fmt(t.recipes.assignNewName, { name: newName })}
            {differs && <span className="meta block">{fmt(t.recipes.assignNewSynonym, { name })}</span>}
          </p>
          <Select label={t.recipes.assignCategory} value={category} onChange={(e) => setCategory(e.target.value)}>
            {ingredientCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
          <Select label={t.recipes.assignDiet} value={diet} onChange={(e) => setDiet(e.target.value as Diet)}>
            {diets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </Select>
          <Toggle checked={staple} onChange={setStaple} label={t.recipes.assignStaple} />
          <Button block size="lg" onClick={() => void create()}>
            {t.common.save}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
