import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CircleCheck } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { diets, gapRegistry, mealTypes, type Diet } from '@recip/shared';
import { fmt, t } from '../../i18n';
import {
  dismissGap,
  setRecipeCuisine,
  setRecipeDiet,
  setRecipeMealTypes,
  useGapList,
  type GapRow,
  type Undo,
} from '../../services/gaps';
import { useCuisines } from '../../services/settings';
import { Button, Chip, EmptyState, Page, PageHeader, RecipeImage, Sheet, cx, toast } from '../../ui';

const G = t.gaps;
const ALL = 'all';
/** Gaps that are filled in a sheet on this page; the others open the editor. */
const SHEET_GAPS = new Set(['diet', 'cuisine', 'mealType']);
/** Where the editor scrolls to for a gap (`?focus=` in RecipeEditPage). */
const EDITOR_GAPS = new Set(['image', 'ingredients', 'amount']);

/**
 * Order of the rows per history entry: going back shows the list as it was, and a row does not move
 * while gaps are filled (it would jump under the finger). New rows go to the end. `last` keeps the
 * content of a finished row while it folds away.
 */
const views = new Map<string, { order: string[]; last: Map<string, GapRow> }>();

/**
 * "Angaben ergänzen" (F57, decision 258): every recipe with a missing detail, chips to filter by detail,
 * one chip per gap that fills it in a sheet or opens the editor at the right place.
 */
export default function GapsPage() {
  const list = useGapList();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const filter = params.get('gap') ?? ALL;
  const [open, setOpen] = useState<{ row: GapRow; gap: string }>();

  const view = useMemo(() => {
    if (!list) return undefined;
    const prev = views.get(location.key) ?? { order: [], last: new Map<string, GapRow>() };
    const seen = new Set(prev.order);
    const order = [...prev.order, ...list.rows.map((r) => r.recipe.id).filter((id) => !seen.has(id))];
    const last = new Map(prev.last);
    for (const row of list.rows) last.set(row.recipe.id, row);
    const next = { order, last, byId: new Map(list.rows.map((r) => [r.recipe.id, r])) };
    views.set(location.key, next);
    return next;
  }, [list, location.key]);
  const order = view?.order;
  const byId = view?.byId ?? new Map<string, GapRow>();

  const matches = (row: GapRow | undefined) => !!row && (filter === ALL || row.gaps.includes(filter));
  const visible = (order ?? []).filter((id) => matches(byId.get(id))).length;
  const chips = gapRegistry.list().filter((g) => (list?.counts.get(g.id) ?? 0) > 0 || g.id === filter);

  const choose = (gap: string) => setParams(gap === ALL ? {} : { gap }, { replace: true });

  return (
    <Page>
      <PageHeader title={G.title} subtitle={G.subtitle} back="/more" />
      {list && order && (
        <>
          {(list.rows.length > 0 || filter !== ALL) && (
            <div role="group" aria-label={G.filterLabel} className="mb-2 flex flex-wrap gap-2" data-testid="gaps-filter">
              <Chip active={filter === ALL} onClick={() => choose(ALL)}>
                {G.all}
              </Chip>
              {chips.map((g) => (
                <Chip key={g.id} active={filter === g.id} onClick={() => choose(g.id)}>
                  {fmt(G.filterCount, { label: G.filter[g.id] ?? g.id, n: list.counts.get(g.id) ?? 0 })}
                </Chip>
              ))}
            </div>
          )}
          {visible === 0 && <EmptyState icon={CircleCheck} title={filter === ALL ? G.emptyTitle : G.emptyFilter} />}
          <ul data-testid="gaps-list">
            {order.map((id) => {
              const row = byId.get(id);
              const shown = row ?? view?.last.get(id);
              if (!shown) return null;
              return (
                <Fold key={id} open={matches(row)}>
                  <GapRowView row={shown} done={!row} onGap={(gap) => setOpen({ row: shown, gap })} />
                </Fold>
              );
            })}
          </ul>
        </>
      )}
      <GapSheet open={open} onClose={() => setOpen(undefined)} />
    </Page>
  );
}

/**
 * A row that folds away (after a short pause) once it no longer belongs to the list, and opens again
 * after "Rückgängig". Rows that were never shown under this filter stay folded without animation.
 */
function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  const [wasOpen, setWasOpen] = useState(open);
  useEffect(() => {
    if (open) setWasOpen(true);
  }, [open]);
  return (
    <li
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      data-open={open || undefined}
      className={cx(
        'grid',
        wasOpen && 'transition-[grid-template-rows,opacity] duration-300',
        open ? 'grid-rows-[1fr] opacity-100' : cx('grid-rows-[0fr] opacity-0', wasOpen && 'delay-500'),
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </li>
  );
}

function GapRowView({ row, done, onGap }: { row: GapRow; done: boolean; onGap: (gap: string) => void }) {
  const r = row.recipe;
  const to = `/recipes/${r.id}`;
  return (
    <div className="flex items-start gap-3 border-b border-divider py-3" data-testid="gap-row" data-recipe={r.id}>
      <Link to={to} tabIndex={-1} aria-hidden className="shrink-0">
        <RecipeImage recipe={r} className="h-16 w-16" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link to={to} className="flex min-h-11 items-center font-bold hyphens-auto break-words">
          <span className="line-clamp-2">{r.title}</span>
        </Link>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {done ? (
            <span className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-strong">
              <CircleCheck size={16} aria-hidden />
              {G.done}
            </span>
          ) : (
            row.gaps.map((gap) => (
              <button
                key={gap}
                type="button"
                onClick={() => onGap(gap)}
                className="inline-flex min-h-11 items-center rounded-chip bg-warning-soft px-3 text-sm font-semibold text-warning"
              >
                {G.chip[gap] ?? gap}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/** After a change: a note at the bottom with "Rückgängig". */
function announce(text: string, undo: Undo | undefined) {
  toast(text, undo ? { durationMs: 8000, action: { label: t.common.undo, onClick: () => void undo() } } : {});
}

async function run(change: Promise<Undo | undefined>, text: string) {
  try {
    announce(text, await change);
  } catch {
    toast(G.saveFailed, { tone: 'error' });
  }
}

function GapSheet({ open, onClose }: { open: { row: GapRow; gap: string } | undefined; onClose: () => void }) {
  const navigate = useNavigate();
  const recipe = open?.row.recipe;
  const gap = open?.gap ?? '';
  const label = G.filter[gap] ?? gap;
  const close = (change?: Promise<Undo | undefined>, text?: string) => {
    onClose();
    if (change && text) void run(change, text);
  };
  const dismiss = () => recipe && close(dismissGap(recipe.id, gap), fmt(G.dismissed, { label }));
  const nothingMissing = (
    <Button variant="secondary" block onClick={dismiss}>
      {G.nothingMissing}
    </Button>
  );

  return (
    <Sheet open={!!open} onClose={onClose} title={recipe?.title ?? ''}>
      {open && recipe && SHEET_GAPS.has(gap) && (
        <SheetChoices row={open.row} gap={gap} onSave={(change) => close(change, fmt(G.saved, { label }))} footer={nothingMissing} />
      )}
      {open && recipe && EDITOR_GAPS.has(gap) && (
        <div className="space-y-3 pt-1">
          <h3 className="font-bold">{G.editorTitle[gap]}</h3>
          <p className="text-[0.95rem]">{fmt(G.editorText[gap] ?? '', { names: editorNames(open.row, gap).join(', ') })}</p>
          {gap === 'amount' && <p className="meta">{G.amountKeepsMark}</p>}
          <div className="space-y-2 pt-1">
            <Button
              block
              onClick={() => {
                onClose();
                // back after saving or leaving returns here, with the same chip and scroll position
                navigate(`/recipes/${recipe.id}/edit?focus=${gap}`, { state: { fromDetail: true } });
              }}
            >
              {G.openEditor}
            </Button>
            {nothingMissing}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function editorNames(row: GapRow, gap: string): string[] {
  const ing = row.recipe.ingredients;
  if (gap === 'ingredients') return ing.filter((i) => i.name?.trim() && !i.ingredientId).map((i) => i.name!.trim());
  if (gap === 'amount') return ing.filter((i) => i.amountUncertain).map((i) => i.name?.trim() || i.raw);
  return [];
}

/** Diet and cuisine save on the first tap; meal types allow several and save with "Fertig". */
function SheetChoices({
  row,
  gap,
  onSave,
  footer,
}: {
  row: GapRow;
  gap: string;
  onSave: (change: Promise<Undo | undefined>) => void;
  footer: ReactNode;
}) {
  const cuisines = useCuisines();
  const id = row.recipe.id;
  const [picked, setPicked] = useState<string[]>(() => row.recipe.mealType ?? []);
  const title = gap === 'diet' ? G.dietTitle : gap === 'cuisine' ? G.cuisineTitle : G.mealTypeTitle;

  return (
    <div className="space-y-3 pt-1">
      <h3 className="font-bold">{title}</h3>
      {gap === 'diet' && (
        <>
          {row.unknown.length > 0 && <p className="text-[0.95rem]">{fmt(G.dietUnknown, { names: row.unknown.join(', ') })}</p>}
          <p className="meta">{G.dietHint}</p>
          <div className="flex flex-wrap gap-2">
            {diets.map((d) => (
              <Chip key={d.id} onClick={() => onSave(setRecipeDiet(id, d.id as Diet))}>
                {t.diet[d.id]}
              </Chip>
            ))}
          </div>
        </>
      )}
      {gap === 'cuisine' && (
        <div className="flex flex-wrap gap-2">
          {(cuisines ?? []).map((c) => (
            <Chip key={c.id} onClick={() => onSave(setRecipeCuisine(id, c.id))}>
              {c.label}
            </Chip>
          ))}
        </div>
      )}
      {gap === 'mealType' && (
        <>
          <div className="flex flex-wrap gap-2">
            {mealTypes.map((m) => (
              <Chip
                key={m.id}
                active={picked.includes(m.id)}
                onClick={() => setPicked((cur) => (cur.includes(m.id) ? cur.filter((x) => x !== m.id) : [...cur, m.id]))}
              >
                {m.label}
              </Chip>
            ))}
          </div>
          <Button block disabled={picked.length === 0} onClick={() => onSave(setRecipeMealTypes(id, picked))}>
            {G.mealTypeDone}
          </Button>
        </>
      )}
      <div className="pt-1">{footer}</div>
    </div>
  );
}
