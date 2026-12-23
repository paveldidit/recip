import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setLocal, useCurrentProfile, useLocalSetting, useProfiles } from '../../services/settings';
import { ChevronDown, CloudUpload, ListChecks, MoreVertical, Plus, ShoppingBasket, Store as StoreIcon, Trash2 } from 'lucide-react';
import {
  ALL_STORES_TAB,
  NO_STORE_TAB,
  extendTabOrder,
  filterByStoreTab,
  groupShoppingRows,
  ingredientCategories,
  openCountsByTab,
  parseIngredientLine,
  resolveShoppingTab,
  storeTabOrder,
  type ShoppingRow,
} from '@recip/shared';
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
  type RecipeRef,
  useRecipeRefs,
  useShoppingItems,
  useShoppingRows,
} from '../../services/shopping';
import { useStores } from '../../services/stores';
import { Avatar, Button, CheckSquare, ConfirmDialog, EmptyState, IconButton, Page, PageHeader, Sheet, cx, toast } from '../../ui';
import { SuggestInput, type Suggestion } from '../../ui/SuggestInput';
import { Tabs } from '../../ui/Tabs';
import { LEAVE_MS, applyOptimistic, createSettler, guardTap, isPinnedTicked, isRepeatedTap, pinTicked, pruneOptimistic, pruneRemoved, withoutRemoved, type TapPoint, type Optimistic, type Settler } from './lib/settle';
import { prefersReducedMotion, useFlip } from './useFlip';
import { ShoppingItemSheet } from './ShoppingItemSheet';
import { StoresSheet } from './StoresSheet';
import { buyForText, rowLabel, rowRecipeLinks } from './lib/item-form';

const REVEAL = 88;
const LONG_PRESS_MS = 500;
/** Horizontal movement before a touch counts as a swipe (decision 232). */
const SWIPE_PX = 16;

/** How long a deleted row stays hidden once its deletion is stored, until the list has been read again (decision 287). */
const HIDE_AFTER_REMOVAL_MS = 1000;

/** Removal message with "Rückgängig" (U5). */
function undoToast(text: string, ids: string[], undo: () => Promise<unknown> = () => restoreShoppingItems(ids)) {
  if (ids.length === 0) return;
  toast(text, {
    durationMs: 6000,
    action: {
      label: t.common.undo,
      onClick: () => void undo(),
    },
  });
}

export default function ShoppingPage() {
  const stored = useShoppingRows();
  /** Ticks shown at once, before the database has them (decision 232). */
  const [optimistic, setOptimistic] = useState<Optimistic>(new Map());
  const lastTaps = useRef(new Map<string, number>());
  /** Records of a row just deleted: hidden at once, before the database has the deletion (decision 287). */
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  /** Last tap on a delete button: the next row moves up under the finger, a double tap must not tick it (decision 287). */
  const deleteTap = useRef<TapPoint | null>(null);
  const showAgain = (ids: string[]) => setRemoved((s) => (ids.some((id) => s.has(id)) ? new Set([...s].filter((id) => !ids.includes(id))) : s));
  /** Running `HIDE_AFTER_REMOVAL_MS` timers by the first record id of the row. */
  const hideTimers = useRef(new Map<string, number>());
  useEffect(() => {
    if (!stored) return;
    setOptimistic((m) => pruneOptimistic(m, stored));
    setRemoved((s) => pruneRemoved(s, stored));
  }, [stored]);
  const allRows = useMemo(
    () => (stored ? applyOptimistic(withoutRemoved(stored, removed), optimistic) : undefined),
    [stored, removed, optimistic],
  );
  // shops and tabs (decision 244)
  const stores = useStores();
  const items = useShoppingItems();
  const storeIds = useMemo(() => new Set((stores ?? []).map((s) => s.id)), [stores]);
  const storeNames = useMemo(() => new Map((stores ?? []).map((s) => [s.id, s.name] as const)), [stores]);
  const tabCounts = useMemo(() => openCountsByTab(allRows ?? [], storeIds), [allRows, storeIds]);
  /**
   * Order of the tabs (decision 278): sorted once per visit, as soon as shops and entries are loaded;
   * afterwards only new shops are added. Set while rendering, so no other order is ever painted.
   */
  const [tabOrder, setTabOrder] = useState<readonly string[]>();
  if (stores && allRows) {
    const next = tabOrder ? extendTabOrder(tabOrder, stores) : storeTabOrder(stores, tabCounts);
    if (next !== tabOrder) setTabOrder(next);
  }
  const remembered = useLocalSetting('shoppingTab');
  // "Alle" until the tabs are there: the remembered tab is then selected with its button present and scrolls into view
  const tab = tabOrder ? resolveShoppingTab(remembered, storeIds) : ALL_STORES_TAB;
  const tabName = tab === ALL_STORES_TAB ? t.shopping.tabAll : tab === NO_STORE_TAB ? t.shopping.tabNone : (storeNames.get(tab) ?? '');
  const rows = useMemo(() => (allRows ? filterByStoreTab(allRows, tab, storeIds) : undefined), [allRows, tab, storeIds]);
  const [storesOpen, setStoresOpen] = useState(false);
  const recipeRefs = useRecipeRefs();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const [text, setText] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  /** Row in "Eintrag bearbeiten" (decision 242). */
  const [editing, setEditing] = useState<ShoppingRow | null>(null);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<'checked' | 'all' | null>(null);
  const inStoreTab = tab !== ALL_STORES_TAB;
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
  /**
   * Origin and "von …" (only for entries from the other person, with the profile picture).
   * Under "Alle" also the shop (decision 244).
   */
  const subtitleOf = (row: ShoppingRow): Subtitle | undefined => {
    const origin = originText(row, recipeRefs);
    const by = row.addedBy && row.addedBy !== me?.id ? profiles?.find((p) => p.id === row.addedBy) : undefined;
    const store = tab === ALL_STORES_TAB && row.storeId ? storeNames.get(row.storeId) : undefined;
    const buyFor = buyForText(row.buyAs);
    return origin || by || store || buyFor ? { origin, by, store, buyFor } : undefined;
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
    // typed in a shop's tab, the entry belongs to that shop (decision 244)
    const storeId = storeIds.has(tab) ? tab : undefined;
    await addShoppingFromText(value, { ...(ingredientId ? { ingredientId } : {}), ...(storeId ? { storeId } : {}) });
  };

  const remove = (row: ShoppingRow) => {
    setOpenKey(null);
    const timerKey = row.itemIds[0] ?? '';
    // deleted, undone and deleted again: the first deletion must not end the hiding of this one
    window.clearTimeout(hideTimers.current.get(timerKey));
    setRemoved((s) => new Set([...s, ...row.itemIds]));
    const removal = removeShoppingItems(row.itemIds).then(
      // normally long forgotten by then; a record that came back meanwhile (sync) must not stay hidden
      () => void hideTimers.current.set(timerKey, window.setTimeout(() => showAgain(row.itemIds), HIDE_AFTER_REMOVAL_MS)),
      () => {
        showAgain(row.itemIds);
        toast(t.shopping.removeFailed, { tone: 'error' });
      },
    );
    undoToast(fmt(t.shopping.itemRemoved, { name: row.text }), row.itemIds, () =>
      // after a deletion still being written, and shown only once restored, so the row does not come and go
      removal.then(() => restoreShoppingItems(row.itemIds)).finally(() => showAgain(row.itemIds)),
    );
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
      <StoreTabs
        order={tabOrder ?? []}
        names={storeNames}
        tab={tab}
        counts={tabCounts}
        onTab={(id) => void setLocal('shoppingTab', id)}
        onEdit={() => setStoresOpen(true)}
      />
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

      <div
        className="mt-2"
        ref={listRef}
        role="tabpanel"
        aria-labelledby={`shop-tab-${tab}`}
        onClickCapture={(e) => {
          if (isRepeatedTap(deleteTap.current, { x: e.clientX, y: e.clientY, at: e.timeStamp })) e.stopPropagation();
        }}
      >
        {!rows ? (
          <div className="h-40 animate-pulse rounded-card bg-surface" aria-busy="true" />
        ) : allRows?.length === 0 ? (
          <EmptyState icon={ShoppingBasket} title={t.shopping.emptyTitle} text={t.shopping.emptyText} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={StoreIcon}
            title={t.shopping.tabEmptyTitle}
            text={tab === NO_STORE_TAB ? t.shopping.tabEmptyNone : t.shopping.tabEmptyStore}
          />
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
                        onDelete={(tap) => {
                          deleteTap.current = tap ?? null;
                          remove(row);
                        }}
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
          stores={stores ?? []}
          recipes={rowRecipeLinks(editing.recipeIds, recipeRefs)}
          onOpenRecipe={(r) => {
            // unsaved changes are dropped as on closing; back leads to the same tab and place (decision 257)
            setEditing(null);
            navigate(r.to);
          }}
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
            {inStoreTab ? t.shopping.clearTab : t.shopping.clearAll}
          </Button>
        </div>
      </Sheet>

      <StoresSheet
        open={storesOpen}
        stores={stores ?? []}
        countOf={(id) => (items ?? []).filter((i) => i.storeId === id).length}
        onClose={() => setStoresOpen(false)}
      />

      <ConfirmDialog
        open={confirm === 'checked'}
        title={t.shopping.removeCheckedTitle}
        text={inStoreTab ? plural(t.shopping.removeCheckedTextTab, done, { name: tabName }) : plural(t.shopping.removeCheckedText, done)}
        confirmLabel={t.shopping.confirmRemove}
        danger
        // acts on the open tab, under "Alle" on the whole list (decision 244)
        onConfirm={() => void removeChecked(tab).then((ids) => undoToast(plural(t.shopping.itemsRemoved, done), ids))}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'all'}
        title={inStoreTab ? fmt(t.shopping.clearTabTitle, { name: tabName }) : t.shopping.clearAllTitle}
        text={inStoreTab ? fmt(t.shopping.clearTabText, { name: tabName }) : t.shopping.clearAllText}
        confirmLabel={t.shopping.confirmRemove}
        danger
        onConfirm={() => void clearShopping(tab).then((ids) => undoToast(plural(t.shopping.itemsRemoved, total), ids))}
        onClose={() => setConfirm(null)}
      />
    </Page>
  );
}

/** Group headings: small and quiet, normal case (decision 234). */
const HEADING = 'px-1 text-[0.8125rem] leading-tight font-semibold text-muted';
const CATEGORY_LABELS = new Map(ingredientCategories.map((c) => [c.id, c.label]));

function originText(row: ShoppingRow, refs: Map<string, RecipeRef>): string | undefined {
  const names = row.recipeIds.map((id) => refs.get(id)?.title).filter((x): x is string => !!x);
  return names.length ? fmt(t.shopping.fromRecipes, { titles: names.join(', ') }) : undefined;
}

interface Subtitle {
  origin?: string;
  by?: { id: string; name: string };
  /** Shop name, only under "Alle". */
  store?: string;
  /** What a product row is for, before the origin: "für 2 EL Saft, Schale" (decision 253). */
  buyFor?: string;
}

/**
 * Tabs below counter and bar (decision 244): "Alle", then the shops and "Ohne Laden" (only with
 * shops) in the order fixed when the list was opened (decision 278), and "+" for the sheet "Läden". Scrolls sideways; only a tap changes the tab,
 * a swipe over the list does not (it deletes an entry).
 */
function StoreTabs({
  order,
  names,
  tab,
  counts,
  onTab,
  onEdit,
}: {
  /** Shop ids and 'none'; ids of deleted shops are skipped. */
  order: readonly string[];
  /** Names of the existing shops. */
  names: ReadonlyMap<string, string>;
  tab: string;
  counts: Map<string, number>;
  onTab: (id: string) => void;
  onEdit: () => void;
}) {
  const tabs = [
    { id: ALL_STORES_TAB, name: t.shopping.tabAll },
    ...order.flatMap((id) => {
      const name = id === NO_STORE_TAB ? (names.size ? t.shopping.tabNone : undefined) : names.get(id);
      return name === undefined ? [] : [{ id, name }];
    }),
  ].map((x) => {
    const n = counts.get(x.id) ?? 0;
    return { ...x, count: n, label: fmt(t.shopping.tabLabel, { name: x.name, n }) };
  });
  return (
    <Tabs idPrefix="shop" label={t.shopping.tabs} tabs={tabs} active={[tab]} onSelect={onTab} className="mb-3">
      <IconButton icon={Plus} label={t.shopping.editStores} variant="secondary" onClick={onEdit} />
    </Tabs>
  );
}

/**
 * One list row. Tap = check/uncheck all records of the row.
 * Long press (or the context menu) opens "Eintrag bearbeiten" (decision 242).
 * Swipe left uncovers the delete button over the right end of the row (Delete/Backspace works too);
 * the row itself stays in place, so its name can still be read (decision 287).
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
  /** With the place of the tap, without it for the Delete key. */
  onDelete: (tap?: TapPoint) => void;
  onEdit: () => void;
}) {
  /** Uncovered width of the delete button while the finger moves. */
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; swiping: boolean; shown: number } | null>(null);
  const longPress = useRef<number | undefined>(undefined);
  const suppressClick = useRef(false);

  const shown = drag ?? (revealed ? REVEAL : 0);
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
      <div
        role="checkbox"
        aria-checked={row.checked}
        tabIndex={0}
        // no text selection or callout menu on a long press (iPhone)
        className="flex min-h-11 touch-pan-y select-none items-center gap-3 px-1 py-1.5 [-webkit-touch-callout:none]"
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
          start.current = { x: e.clientX, y: e.clientY, swiping: false, shown: 0 };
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
          if (s.swiping) {
            s.shown = Math.max(0, Math.min(REVEAL, (revealed ? REVEAL : 0) - dx));
            setDrag(s.shown);
          }
        }}
        onPointerUp={() => {
          cancelLongPress();
          const s = start.current;
          start.current = null;
          if (s?.swiping) {
            suppressClick.current = true;
            // from the ref: after a quick swipe the last `drag` is not rendered yet (decision 287)
            onReveal(s.shown > REVEAL / 2);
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
          {/* what a product row is for, its own line before the origin, wraps with large text (decision 253) */}
          {subtitle?.buyFor && <p className="text-xs leading-tight break-words text-muted">{subtitle.buyFor}</p>}
          {subtitle && (subtitle.store || subtitle.origin || subtitle.by) && (
            <p className="flex min-w-0 items-center gap-1 text-xs leading-tight text-muted">
              {subtitle.store && <span className="shrink-0 font-semibold">{subtitle.store}</span>}
              {subtitle.store && (subtitle.origin || subtitle.by) && <span aria-hidden>·</span>}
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
      <button
        type="button"
        tabIndex={revealed ? 0 : -1}
        aria-label={t.shopping.deleteItem}
        onClick={(e) => onDelete({ x: e.clientX, y: e.clientY, at: e.timeStamp })}
        className={cx(
          'absolute inset-y-0 right-0 flex items-center justify-center bg-danger-soft text-danger',
          drag === null && 'transition-[clip-path] duration-200',
        )}
        // the clipped part takes no taps, they reach the row below
        style={{ width: REVEAL, clipPath: `inset(0 0 0 ${REVEAL - shown}px)` }}
      >
        <Trash2 size={20} aria-hidden />
      </button>
    </div>
  );
}
