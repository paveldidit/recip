import { useEffect, useMemo, useRef, useState } from 'react';
import { setLocal, useCurrentProfile, useLocalSetting, useProfiles } from '../../services/settings';
import { ChevronDown, CloudUpload, ListChecks, MoreVertical, ShoppingBasket, Trash2 } from 'lucide-react';
import { groupShoppingRows, ingredientCategories, parseIngredientLine, type ShoppingRow } from '@recip/shared';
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
import { Avatar, Button, CheckSquare, ConfirmDialog, EmptyState, IconButton, Page, PageHeader, Sheet, cx, toast } from '../../ui';
import { SuggestInput, type Suggestion } from '../../ui/SuggestInput';
import { LEAVE_MS, applyOptimistic, createSettler, guardTap, isPinnedTicked, pinTicked, pruneOptimistic, type Optimistic, type Settler } from './lib/settle';
import { prefersReducedMotion, useFlip } from './useFlip';
import { ShoppingItemSheet } from './ShoppingItemSheet';
import { rowLabel } from './lib/item-form';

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
  /** Row in "Eintrag bearbeiten" (decision 242). */
  const [editing, setEditing] = useState<ShoppingRow | null>(null);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<'checked' | 'all' | null>(null);
  /**
   * Records ticked since the last pause keep their place (decision 233): one shared timer,
   * restarted by every tap; 3 s after the last tap all of them move down together.
   */
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const [leaving, setLeaving] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const flip = useFlip(listRef);
  const settler = useRef<Settler | null>(null);
  useEffect(() => {
    const s = createSettler({
      leaveMs: prefersReducedMotion() ? 0 : LEAVE_MS,
      onLeave: () => setLeaving(true),
      onResume: () => setLeaving(false),
      onSettle: () => {
        flip();
        setPinned(new Set());
        setLeaving(false);
      },
    });
    settler.current = s;
    return () => s.dispose();
  }, [flip]);
  const doneOpen = useLocalSetting('shoppingDoneOpen') ?? false;
  const profiles = useProfiles();
  const me = useCurrentProfile();
  const groups = useMemo(() => (rows ? groupShoppingRows(rows, (id) => catalog?.get(id)?.category, pinned) : undefined), [rows, catalog, pinned]);
  const toggle = (row: ShoppingRow) => {
    if (guardTap(lastTaps.current, row.itemIds, performance.now())) return;
    const next = !row.checked;
    if (next) setPinned((p) => pinTicked(p, row.itemIds));
    settler.current?.tap();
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
      <div className="-mt-2 mb-1.5 flex items-center justify-between gap-2">
        <p className="meta shrink-0 whitespace-nowrap" aria-live="polite">
          {fmt(t.shopping.counter, { open, done })}
        </p>
        <SyncBadge className="min-w-0" />
      </div>
      <div
        role="progressbar"
        aria-label={t.shopping.progress}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mb-3 h-1 overflow-hidden rounded-full bg-surface"
      >
        <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
      </div>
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

      <div className="mt-2" ref={listRef}>
        {!rows ? (
          <div className="h-40 animate-pulse rounded-card bg-surface" aria-busy="true" />
        ) : rows.length === 0 ? (
          <EmptyState icon={ShoppingBasket} title={t.shopping.emptyTitle} text={t.shopping.emptyText} />
        ) : (
          <>
            {open === 0 && <p className="meta mt-3 mb-1 px-1">{t.shopping.allDoneText}</p>}
            {(groups ?? []).map((g) => {
              const isDone = g.id === 'done';
              const items = (
                <ul id={isDone ? 'shop-done-list' : undefined}>
                  {g.rows.map((row) => (
                    <li
                      key={row.key}
                      data-flip-key={row.itemIds[0]}
                      className={cx('transition-opacity duration-200', leaving && isPinnedTicked(row, pinned) && 'opacity-0')}
                    >
                      <ListRow
                        row={row}
                        subtitle={subtitleOf(row)}
                        revealed={openKey === row.key}
                        onReveal={(v) => setOpenKey(v ? row.key : null)}
                        onDelete={() => remove(row)}
                        onEdit={() => {
                          setOpenKey(null);
                          setEditing(row);
                        }}
                        onToggle={() => toggle(row)}
                        pending={isPending(row)}
                        syncOn={syncOn}
                      />
                    </li>
                  ))}
                </ul>
              );
              if (isDone) {
                // collapsed "Erledigt (n)" at the end, like a note app's checklist (decision 233)
                return (
                  <section key="done" aria-labelledby="shop-done" className="mt-1" data-flip-key="h:done">
                    <div className="relative -mx-1 flex min-h-11 items-center gap-2 px-1">
                      <ChevronDown size={18} aria-hidden className={cx('shrink-0 text-muted transition-transform', !doneOpen && '-rotate-90')} />
                      <h2 id="shop-done" className={HEADING}>
                        {fmt(t.shopping.doneToggle, { n: g.rows.length })}
                      </h2>
                      <button
                        type="button"
                        aria-expanded={doneOpen}
                        aria-controls="shop-done-list"
                        aria-label={doneOpen ? t.shopping.hideDone : t.shopping.showDone}
                        onClick={() => void setLocal('shoppingDoneOpen', !doneOpen)}
                        className="absolute inset-0 rounded-control"
                      />
                    </div>
                    {doneOpen && items}
                  </section>
                );
              }
              return (
                <section key={g.id} aria-labelledby={`shop-${g.id}`}>
                  <h2 id={`shop-${g.id}`} data-flip-key={`h:${g.id}`} className={cx(HEADING, 'mt-3 mb-0.5')}>
                    {fmt(t.shopping.groupHeading, { name: CATEGORY_LABELS.get(g.id) ?? g.id, n: g.rows.length })}
                  </h2>
                  {items}
                </section>
              );
            })}
            <p className="mt-4 px-1 text-xs text-muted" data-flip-key="hint">
              {t.shopping.deleteHint}
            </p>
          </>
        )}
      </div>

      {editing && (
        <ShoppingItemSheet
          key={editing.key}
          row={editing}
          onClose={() => setEditing(null)}
          onDelete={() => {
            setEditing(null);
            remove(editing);
          }}
        />
      )}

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

/** Group headings: small and quiet, normal case (decision 234). */
const HEADING = 'px-1 text-[0.8125rem] leading-tight font-semibold text-muted';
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
 * Long press (or the context menu) opens "Eintrag bearbeiten" (decision 242).
 * Swipe left reveals the delete button (Delete/Backspace works too).
 */
function ListRow({
  row,
  subtitle,
  revealed,
  onReveal,
  onDelete,
  onEdit,
  onToggle,
  pending,
  syncOn,
}: {
  row: ShoppingRow;
  onToggle: () => void;
  pending: boolean;
  syncOn: boolean;
  subtitle: Subtitle | undefined;
  revealed: boolean;
  onReveal: (v: boolean) => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const longPress = useRef<number | undefined>(undefined);
  const suppressClick = useRef(false);

  const offset = drag ?? (revealed ? -REVEAL : 0);
  const { quantity, text } = rowLabel(row);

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
        <Trash2 size={20} aria-hidden />
      </button>
      <div
        role="checkbox"
        aria-checked={row.checked}
        tabIndex={0}
        // no text selection or callout menu on a long press (iPhone)
        className={cx(
          'relative flex min-h-11 touch-pan-y select-none items-center gap-3 bg-bg px-1 py-1.5 [-webkit-touch-callout:none]',
          drag === null && 'transition-transform duration-200',
        )}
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
          // Android sends this after the long press timer has already opened the sheet
          if (suppressClick.current) return;
          cancelLongPress();
          onEdit();
        }}
        onPointerDown={(e) => {
          suppressClick.current = false;
          start.current = { x: e.clientX, y: e.clientY, swiping: false };
          cancelLongPress();
          longPress.current = window.setTimeout(() => {
            suppressClick.current = true;
            start.current = null;
            onEdit();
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
        <CheckSquare checked={row.checked} />
        <div className="min-w-0 flex-1">
          {/* quantity first, same size, one paragraph: "4 große Kartoffeln" (decision 243) */}
          <p className={cx('text-base leading-snug break-words', row.checked && 'text-muted line-through')}>
            {quantity && <span className="tabular-nums">{quantity} </span>}
            <span>{text}</span>
          </p>
          {subtitle && (
            <p className="flex min-w-0 items-center gap-1 text-xs leading-tight text-muted">
              {subtitle.origin && <span className="truncate">{subtitle.origin}</span>}
              {subtitle.origin && subtitle.by && <span aria-hidden>·</span>}
              {subtitle.by && (
                <span className="inline-flex shrink-0 items-center gap-1">
                  <Avatar profileId={subtitle.by.id} size={14} />
                  {fmt(t.shopping.addedBy, { name: subtitle.by.name })}
                </span>
              )}
            </p>
          )}
        </div>
        {/* fixed slot while sync is on, so the wrapping never changes when the entry gets uploaded (decision 237) */}
        {syncOn && (
          <span className="w-3.5 shrink-0 text-muted" title={pending ? t.shopping.notSynced : undefined}>
            {pending && (
              <>
                <CloudUpload size={14} aria-hidden />
                <span className="sr-only">{t.shopping.notSynced}</span>
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
