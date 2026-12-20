import { useEffect, useMemo, useRef, useState } from 'react';
import { useCurrentProfile, useProfiles } from '../../services/settings';
import { CloudUpload, ListChecks, MoreVertical, ShoppingBasket, Trash2 } from 'lucide-react';
import { formatQuantity, groupShoppingRows, ingredientCategories, parseIngredientLine, type ShoppingRow } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { SyncBadge } from '../../app/SyncBadge';
import { useCatalog } from '../../services/catalog';
import { usePendingRecordIds, useSyncState } from '../../services/sync';
import {
  addShoppingFromText,
  clearShopping,
  removeChecked,
  removeShoppingItems,
  restoreShoppingItems,
  setChecked,
  useRecipeTitles,
  useShoppingRows,
} from '../../services/shopping';
import { Avatar, Button, CheckCircle, ConfirmDialog, EmptyState, IconButton, Page, PageHeader, Sheet, cx, toast } from '../../ui';
import { SuggestInput, type Suggestion } from '../../ui/SuggestInput';
import { applyOptimistic, guardTap, pruneOptimistic, type Optimistic } from './lib/settle';

const REVEAL = 88;
const LONG_PRESS_MS = 500;
/** Horizontal movement before a touch counts as a swipe (decision 232). */
const SWIPE_PX = 16;

/** Removal message with "Rückgängig" (U5). */
function undoToast(text: string, ids: string[]) {
  if (ids.length === 0) return;
  toast(text, { durationMs: 6000, action: { label: t.common.undo, onClick: () => void restoreShoppingItems(ids) } });
}

export default function ShoppingPage() {
  const stored = useShoppingRows();
  /** Ticks shown at once, before the database has them (decision 232). */
  const [optimistic, setOptimistic] = useState<Optimistic>(new Map());
  const lastTaps = useRef(new Map<string, number>());
  useEffect(() => {
    if (stored) setOptimistic((m) => pruneOptimistic(m, stored));
  }, [stored]);
  const rows = useMemo(() => (stored ? applyOptimistic(stored, optimistic) : undefined), [stored, optimistic]);
  const titles = useRecipeTitles();
  const catalog = useCatalog();
  const [text, setText] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<'checked' | 'all' | null>(null);
  /** Items ticked a moment ago stay in place for a short while (section 3: "is it gone now?"). */
  const [keepInPlace, setKeepInPlace] = useState<ReadonlySet<string>>(new Set());
  const profiles = useProfiles();
  const me = useCurrentProfile();
  const groups = useMemo(() => (rows ? groupShoppingRows(rows, (id) => catalog?.get(id)?.category, keepInPlace) : undefined), [rows, catalog, keepInPlace]);
  const toggle = (row: ShoppingRow) => {
    if (guardTap(lastTaps.current, row.itemIds, performance.now())) return;
    const next = !row.checked;
    if (next) {
      const ids = row.itemIds;
      setKeepInPlace((s) => new Set([...s, ...ids]));
      window.setTimeout(() => setKeepInPlace((s) => new Set([...s].filter((x) => !ids.includes(x)))), KEEP_IN_PLACE_MS);
    }
    setOptimistic((m) => new Map(m).set(row.key, next));
    setChecked(row.itemIds, next).catch(() => {
      setOptimistic((m) => {
        const n = new Map(m);
        n.delete(row.key);
        return n;
      });
      toast(t.shopping.checkFailed, { tone: 'error' });
    });
  };
  /** Origin and "von …" (only for entries from the other person, with the profile picture). */
  const subtitleOf = (row: ShoppingRow): Subtitle | undefined => {
    const origin = originText(row, titles);
    const by = row.addedBy && row.addedBy !== me?.id ? profiles?.find((p) => p.id === row.addedBy) : undefined;
    return origin || by ? { origin, by } : undefined;
  };
  const syncOn = useSyncState().status !== 'disabled';
  const pendingIds = usePendingRecordIds('shopping');
  const isPending = (row: ShoppingRow) => syncOn && !!pendingIds && row.itemIds.some((id) => pendingIds.has(id));
  const pendingRows = rows?.filter(isPending).length ?? 0;

  const open = rows?.filter((r) => !r.checked).length ?? 0;
  const done = rows?.filter((r) => r.checked).length ?? 0;
  const total = open + done;
  // counted as shown: a combined row is one entry, however many records it holds (U25)

  const suggestions: Suggestion[] = useMemo(() => {
    const name = parseIngredientLine(text).name;
    if (!catalog || !name) return [];
    return catalog.search(name, 5).map((i) => ({ id: i.id, label: i.name }));
  }, [catalog, text]);

  const submit = async (value: string, ingredientId?: string) => {
    setText('');
    await addShoppingFromText(value, ingredientId ? { ingredientId } : {});
  };

  const remove = (row: ShoppingRow) => {
    setOpenKey(null);
    void removeShoppingItems(row.itemIds);
    undoToast(fmt(t.shopping.itemRemoved, { name: row.text }), row.itemIds);
  };

  return (
    <Page>
      <PageHeader
        title={t.shopping.title}
        actions={<IconButton icon={MoreVertical} label={t.shopping.menu} onClick={() => setMenu(true)} disabled={total === 0} />}
      />
      <div className="-mt-2 mb-3 flex items-center justify-between gap-2">
        <p className="meta" aria-live="polite">
          {fmt(t.shopping.counter, { open, done })}
        </p>
        <SyncBadge />
      </div>
      <div
        role="progressbar"
        aria-label={t.shopping.progress}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface"
      >
        <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
      </div>
      {syncOn && total > 0 && (
        <p className="meta -mt-2 mb-4 flex items-start gap-1.5" aria-live="polite">
          {pendingRows > 0 && <CloudUpload size={16} aria-hidden className="mt-0.5 shrink-0" />}
          {pendingRows > 0 ? plural(t.shopping.sharedPending, pendingRows) : t.shopping.sharedOk}
        </p>
      )}

      <SuggestInput
        value={text}
        onChange={setText}
        onSubmit={(v) => void submit(v)}
        onPick={(s) => void submit(text, s.id)}
        suggestions={suggestions}
        placeholder={t.shopping.inputPlaceholder}
        label={t.shopping.inputLabel}
        submitLabel={t.shopping.addItem}
      />

      <div className="mt-4">
        {!rows ? (
          <div className="h-40 animate-pulse rounded-card bg-surface" aria-busy="true" />
        ) : rows.length === 0 ? (
          <EmptyState icon={ShoppingBasket} title={t.shopping.emptyTitle} text={t.shopping.emptyText} />
        ) : (
          <>
            {open === 0 && <p className="meta mb-2 px-1">{t.shopping.allDoneText}</p>}
            {(groups ?? []).map((g) => (
              <section key={g.id} aria-labelledby={`shop-${g.id}`} className="mb-2">
                <h2 id={`shop-${g.id}`} className="meta mt-3 mb-1 px-1 font-bold tracking-wide uppercase">
                  {g.id === 'done' ? t.shopping.doneHeading : (CATEGORY_LABELS.get(g.id) ?? g.id)}
                </h2>
                <ul className="divide-y divide-divider">
                  {g.rows.map((row) => (
                    <li key={row.key}>
                      <ListRow
                        row={row}
                        subtitle={subtitleOf(row)}
                        revealed={openKey === row.key}
                        onReveal={(v) => setOpenKey(v ? row.key : null)}
                        onDelete={() => remove(row)}
                        onToggle={() => toggle(row)}
                        pending={isPending(row)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="meta mt-3 px-1">{t.shopping.deleteHint}</p>
          </>
        )}
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title={t.shopping.menu}>
        <div className="space-y-2 pb-2">
          <Button
            variant="secondary"
            block
            icon={ListChecks}
            disabled={done === 0}
            onClick={() => {
              setMenu(false);
              setConfirm('checked');
            }}
          >
            {t.shopping.removeChecked}
          </Button>
          <Button
            variant="danger"
            block
            icon={Trash2}
            onClick={() => {
              setMenu(false);
              setConfirm('all');
            }}
          >
            {t.shopping.clearAll}
          </Button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirm === 'checked'}
        title={t.shopping.removeCheckedTitle}
        text={plural(t.shopping.removeCheckedText, done)}
        confirmLabel={t.shopping.confirmRemove}
        danger
        onConfirm={() => void removeChecked().then((ids) => undoToast(plural(t.shopping.itemsRemoved, done), ids))}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'all'}
        title={t.shopping.clearAllTitle}
        text={t.shopping.clearAllText}
        confirmLabel={t.shopping.confirmRemove}
        danger
        onConfirm={() => void clearShopping().then((ids) => undoToast(plural(t.shopping.itemsRemoved, total), ids))}
        onClose={() => setConfirm(null)}
      />
    </Page>
  );
}

const KEEP_IN_PLACE_MS = 2500;
const CATEGORY_LABELS = new Map(ingredientCategories.map((c) => [c.id, c.label]));

function originText(row: ShoppingRow, titles: Map<string, string>): string | undefined {
  const names = row.recipeIds.map((id) => titles.get(id)).filter((x): x is string => !!x);
  return names.length ? fmt(t.shopping.fromRecipes, { titles: names.join(', ') }) : undefined;
}

interface Subtitle {
  origin?: string;
  by?: { id: string; name: string };
}

/**
 * One list row. Tap = check/uncheck all records of the row.
 * Swipe left or long-press reveals the delete button (Delete/Backspace works too).
 */
function ListRow({
  row,
  subtitle,
  revealed,
  onReveal,
  onDelete,
  onToggle,
  pending,
}: {
  row: ShoppingRow;
  onToggle: () => void;
  pending: boolean;
  subtitle: Subtitle | undefined;
  revealed: boolean;
  onReveal: (v: boolean) => void;
  onDelete: () => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const longPress = useRef<number | undefined>(undefined);
  const suppressClick = useRef(false);

  const offset = drag ?? (revealed ? -REVEAL : 0);
  const quantity = formatQuantity({ ...(row.amount !== undefined ? { amount: row.amount } : {}), ...(row.amountMax !== undefined ? { amountMax: row.amountMax } : {}), ...(row.unit ? { unit: row.unit } : {}) });

  const cancelLongPress = () => {
    window.clearTimeout(longPress.current);
    longPress.current = undefined;
  };
  /**
   * After a swipe or long press the browser often sends no click (pointer capture, context menu).
   * The lock must then not swallow the next real tap: it ends once this gesture is over.
   */
  const releaseSuppress = () => {
    if (suppressClick.current) window.setTimeout(() => (suppressClick.current = false), 0);
  };

  return (
    <div className="relative overflow-hidden">
      <button
        type="button"
        tabIndex={revealed ? 0 : -1}
        aria-label={t.shopping.deleteItem}
        onClick={onDelete}
        className="absolute inset-y-0 right-0 flex items-center justify-center bg-danger-soft text-danger"
        style={{ width: REVEAL }}
      >
        <Trash2 size={22} aria-hidden />
      </button>
      <div
        role="checkbox"
        aria-checked={row.checked}
        tabIndex={0}
        className={cx('relative flex min-h-16 touch-pan-y select-none items-center gap-4 bg-bg py-2.5 pr-1', drag === null && 'transition-transform duration-200')}
        style={{ transform: `translateX(${offset}px)` }}
        onClick={() => {
          // only the click right after a swipe or long press is swallowed (decision 232)
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (revealed) onReveal(false);
          else onToggle();
        }}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onToggle();
          } else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            onDelete();
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          onReveal(true);
        }}
        onPointerDown={(e) => {
          suppressClick.current = false;
          start.current = { x: e.clientX, y: e.clientY, swiping: false };
          cancelLongPress();
          longPress.current = window.setTimeout(() => {
            suppressClick.current = true;
            start.current = null;
            onReveal(true);
          }, LONG_PRESS_MS);
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (!s.swiping && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) cancelLongPress();
          if (!s.swiping && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 1.5 * Math.abs(dy)) {
            s.swiping = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // pointer already gone (lifted between the events): the swipe still works without capture
            }
          }
          if (s.swiping) setDrag(Math.max(-REVEAL, Math.min(0, (revealed ? -REVEAL : 0) + dx)));
        }}
        onPointerUp={() => {
          cancelLongPress();
          const s = start.current;
          start.current = null;
          if (s?.swiping) {
            suppressClick.current = true;
            onReveal((drag ?? 0) < -REVEAL / 2);
            setDrag(null);
          }
          releaseSuppress();
        }}
        onPointerCancel={() => {
          cancelLongPress();
          start.current = null;
          setDrag(null);
          releaseSuppress();
        }}
      >
        <CheckCircle checked={row.checked} size={30} />
        <div className="min-w-0 flex-1">
          <p className={cx('truncate text-[1.02rem] font-bold', row.checked && 'text-muted line-through')}>{row.text}</p>
          {subtitle && (
            <p className={cx('meta flex min-w-0 items-center gap-1', row.checked && 'line-through')}>
              {subtitle.origin && <span className="truncate">{subtitle.origin}</span>}
              {subtitle.origin && subtitle.by && <span aria-hidden>·</span>}
              {subtitle.by && (
                <span className="inline-flex shrink-0 items-center gap-1">
                  <Avatar profileId={subtitle.by.id} size={18} />
                  {fmt(t.shopping.addedBy, { name: subtitle.by.name })}
                </span>
              )}
            </p>
          )}
        </div>
        {pending && (
          <span className="shrink-0 text-muted" title={t.shopping.notSynced}>
            <CloudUpload size={18} aria-hidden />
            <span className="sr-only">{t.shopping.notSynced}</span>
          </span>
        )}
        {quantity && <span className={cx('shrink-0 pr-2 text-[0.95rem] font-semibold tabular-nums', row.checked ? 'text-muted line-through' : 'text-text')}>{quantity}</span>}
      </div>
    </div>
  );
}
