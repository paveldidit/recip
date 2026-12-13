import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
import { ingredientCategories, diets, type Diet, type Ingredient, type IngredientCatalog, type RecipeIngredient } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { createIngredient, getCatalog, learnSynonym } from '../../../services/catalog';
import { Button, CatalogIngredientSheet, Sheet, TextField, Toggle, cx, dismissToast, toast } from '../../../ui';
import { Select } from '../../../ui/Select';
import { displayIngredient, groupIngredients } from '../lib/ingredient-display';
import { GuessedMark } from './GuessedMark';

/** Live preview of the parsed ingredients with match status; unmatched ones can be assigned. */
export function IngredientPreview({ ingredients, catalog }: { ingredients: RecipeIngredient[]; catalog: IngredientCatalog }) {
  const [assign, setAssign] = useState<{ name: string } | null>(null);
  const [editing, setEditing] = useState<Ingredient>();
  // the toast's "Im Katalog bearbeiten" opens the sheet here; it goes away with this list (decision 202)
  const toastId = useRef<number>(undefined);
  useEffect(() => () => {
    if (toastId.current !== undefined) dismissToast(toastId.current);
  }, []);
  const assigned = (id: string, message: string) => {
    if (toastId.current !== undefined) dismissToast(toastId.current);
    toastId.current = toast(message, {
      durationMs: 8000,
      action: {
        label: t.recipes.assignEditInCatalog,
        onClick: () => void getCatalog().then((c) => setEditing(c.get(id))),
      },
    });
  };
  const unmatched = ingredients.filter((i) => !i.ingredientId && !i.optional).length;
  const groups = groupIngredients(ingredients);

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
          <ul className="space-y-1.5">
            {g.items.map(({ item, index }) => {
              const d = displayIngredient(item);
              const ok = !!item.ingredientId;
              const catName = ok ? catalog.get(item.ingredientId!)?.name : undefined;
              return (
                <li key={index} className={cx('flex min-h-12 items-center gap-2 rounded-control px-3 py-1.5', ok ? 'bg-surface' : 'bg-warning-soft')}>
                  <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', ok ? 'bg-accent-soft text-accent-strong' : 'text-warning')}>
                    {ok ? <Check size={15} strokeWidth={3} aria-label={t.recipes.matchOk} /> : <AlertTriangle size={18} aria-label={t.recipes.matchMissing} />}
                  </span>
                  <span className="min-w-0 flex-1 text-[0.95rem]">
                    <span className="font-bold tabular-nums">{d.quantity}</span> {d.name}
                    {d.guessed && <GuessedMark />}
                    {d.note && <span className="text-muted">, {d.note}</span>}
                    {catName && catName.toLowerCase() !== d.name.toLowerCase() && <span className="meta block">→ {catName}</span>}
                  </span>
                  {!ok && (
                    <Button size="sm" variant="secondary" className="min-h-11" onClick={() => setAssign({ name: item.name ?? item.raw })}>
                      {t.recipes.assign}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {assign && <AssignSheet name={assign.name} catalog={catalog} onAssigned={assigned} onClose={() => setAssign(null)} />}
      {editing && <CatalogIngredientSheet key={editing.id} ingredient={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

/** Assign free text to a catalog ingredient (learns a synonym) or create a new ingredient. */
function AssignSheet({
  name,
  catalog,
  onAssigned,
  onClose,
}: {
  name: string;
  catalog: IngredientCatalog;
  /** After assigning or creating: id of the catalog ingredient and the message for the toast. */
  onAssigned: (id: string, message: string) => void;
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

  const assignTo = async (id: string, label: string) => {
    await learnSynonym(id, name);
    onAssigned(id, fmt(t.recipes.assignLearned, { name, target: label }));
    onClose();
  };
  const create = async () => {
    // the line's name stays findable as a synonym of the new ingredient
    const id = await createIngredient({ name: newName, category, diet, isStaple: staple, synonyms: differs ? [name.trim()] : [] });
    onAssigned(id, differs ? fmt(t.recipes.assignCreatedAs, { name, target: newName }) : fmt(t.recipes.assignLearned, { name, target: newName }));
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
                <button type="button" className="flex min-h-12 w-full items-center justify-between text-left font-semibold" onClick={() => void assignTo(i.id, i.name)}>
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
