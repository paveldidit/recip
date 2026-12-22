import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AlignJustify, BookOpen, ChevronRight, Inbox, LayoutGrid, List, ListChecks, Plus, PencilLine, Rows3, Search, SearchX, Trash2, X, type LucideIcon } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fmt, plural, t } from '../../../i18n';
import { setFilter, resetFilters, resetFiltersExcept, setQuery, useFilterContext, useFilterState } from '../../../services/filter-state';
import { deleteRecipes, restoreRecipes, useRecipeViews } from '../../../services/recipes';
import { useInboxCount } from '../../../services/import';
import { useSearchIndex } from '../../../services/search';
import { setLocal, useCurrentProfile, useCuisines, useLocalSetting } from '../../../services/settings';
import { Avatar, Button, ConfirmDialog, EmptyState, IconButton, Page, SearchField, Wordmark, toast } from '../../../ui';
import { BottomBar } from '../../../ui/BottomBar';
import { Tabs, tabDomId } from '../../../ui/Tabs';
import { VirtualList } from '../../../ui/VirtualList';
import { AddToCollectionSheet } from '../../collections/CollectionSheets';
import { Notice } from '../../settings/components/Notice';
import { FilterBar } from '../components/FilterBar';
import { RecipeRow, rowGapFor, rowHeightFor } from '../components/RecipeRow';
import { ALL_MEAL_TYPES_TAB, queryRecipesByTab } from '../lib/list-model';
import { MEAL_TYPE_FILTER, activeFilterCount } from '../../../domain/filters';
import { nextListView, type ListView } from '../../../domain/list-views';

/** The view button shows the current view (decision 170). */
const viewIcons: Record<ListView, LucideIcon> = { grid: LayoutGrid, list: List, compact: Rows3, text: AlignJustify };

function greeting(name: string | undefined): string {
  const h = new Date().getHours();
  const g = h < 11 ? t.recipes.greeting.morning : h < 18 ? t.recipes.greeting.day : t.recipes.greeting.evening;
  return name ? fmt(t.recipes.greetingName, { greeting: g, name }) : g;
}

export default function RecipeListPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const seed = params.get('seed');
  useEffect(() => {
    // Demo data for screenshots (`?seed=1`, `?seed=many`, `?seed=14` = 14 extra recipes) – only in dev or in a build made with VITE_RECIP_DEMO=1 (dead code otherwise).
    if (!(import.meta.env.DEV || import.meta.env.VITE_RECIP_DEMO) || !seed) return;
    void import('../lib/demo-seed').then((m) => m.seedDemo({ extraRecipes: seed === 'many' ? 1000 : Number(seed) || 0 }));
  }, [seed]);
  const views = useRecipeViews();
  const inboxCount = useInboxCount() ?? 0;
  const ctx = useFilterContext();
  const { filters, query } = useFilterState();
  const deferredQuery = useDeferredValue(query);
  const sortId = useLocalSetting('sortId') ?? 'recent';
  const layout = useLocalSetting('listView') ?? 'list';
  const profile = useCurrentProfile();
  const cuisines = useCuisines(true);
  const recipes = useMemo(() => views?.map((v) => v.recipe), [views]);
  const index = useSearchIndex(recipes);
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  /** Recipes waiting for the delete confirmation (kept apart from the selection so the dialog text stays put while it closes). */
  const [toDelete, setToDelete] = useState<string[] | null>(null);

  const listResult = useMemo(
    () => (views && ctx ? queryRecipesByTab({ views, filters, ctx, query: deferredQuery, index, sortId }) : undefined),
    [views, ctx, filters, deferredQuery, index, sortId],
  );
  const result = listResult?.views ?? [];
  const cuisineLabels = useMemo(() => new Map(cuisines?.map((c) => [c.id, c.label])), [cuisines]);
  const grid = layout === 'grid';
  const nextLayout = nextListView(layout);
  /** Filters in the bar; the meal type is a tab (decision 261). */
  const barFilterCount = activeFilterCount({ ...filters, [MEAL_TYPE_FILTER]: undefined });
  const activeTabs = listResult?.activeTabs ?? [ALL_MEAL_TYPES_TAB];
  // the search field only shows after a tap on the icon, or while a search is active (decision 260)
  const [searchOpen, setSearchOpen] = useState(query !== '');
  const searchRef = useRef<HTMLInputElement>(null);
  const toggleSearch = () => {
    if (searchOpen) {
      setQuery('');
      setSearchOpen(false);
      return;
    }
    // focus within the tap: iOS only opens the keyboard then
    flushSync(() => setSearchOpen(true));
    searchRef.current?.focus();
  };
  const hasFilter = activeFilterCount(filters) > 0 || query.trim().length > 0;

  /** "Alle auswählen" means the visible recipes (after search and filters), decision 169. */
  const allSelected = !!selection && result.length > 0 && result.every((v) => selection.has(v.recipe.id));

  const toggle = (id: string) =>
    setSelection((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Page>
      {/* the greeting has its own line, four buttons beside it would cut it off (decision 260); with large text
          the buttons move below the wordmark instead of covering it (decision 247) */}
      <header className="flex flex-wrap items-center gap-x-1.5 pt-5 pb-4">
        <p className="meta flex w-full min-w-0 items-center gap-1.5" data-testid="home-greeting">
          {profile && <Avatar profileId={profile.id} size={22} />}
          <span className="truncate">{greeting(profile?.name)}</span>
        </p>
        <h1 className="page-title min-w-min flex-1 text-[2rem]">
          <Wordmark />
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <IconButton
            icon={searchOpen ? X : Search}
            label={searchOpen ? t.recipes.searchClose : t.recipes.searchOpen}
            aria-expanded={searchOpen}
            variant="secondary"
            onClick={toggleSearch}
          />
          <IconButton
            icon={viewIcons[layout]}
            label={fmt(t.recipes.viewSwitch, { current: t.recipes.viewNames[layout], next: t.recipes.viewNames[nextLayout] })}
            variant="secondary"
            onClick={() => void setLocal('listView', nextLayout)}
          />
          <IconButton icon={PencilLine} label={t.recipes.createRecipe} variant="primary" onClick={() => navigate('/recipes/new')} />
          <IconButton icon={Plus} label={t.recipes.importRecipeLabel} variant="primary" onClick={() => navigate('/import')} />
        </div>
      </header>

      {searchOpen && (
        <div className="mb-3">
          <SearchField inputRef={searchRef} value={query} onChange={setQuery} placeholder={t.recipes.searchPlaceholder} label={t.recipes.searchLabel} />
        </div>
      )}

      {listResult ? (
        <Tabs
          idPrefix="meal"
          label={t.recipes.mealTypeTabs}
          tabs={listResult.tabs.map((x) => ({ ...x, label: fmt(t.recipes.mealTypeTab, { name: x.name, count: plural(t.recipes.resultCount, x.count) }) }))}
          active={activeTabs}
          onSelect={(id) => setFilter(MEAL_TYPE_FILTER, id === ALL_MEAL_TYPES_TAB ? undefined : [id])}
        />
      ) : (
        <div className="h-12" />
      )}

      {listResult && listResult.keywords.length > 0 && (
        <p className="meta mt-2 px-1">{fmt(t.recipes.searchKeywords, { list: listResult.keywords.map((k) => k.label).join(', ') })}</p>
      )}

      <div className="mt-3">
        {ctx ? (
          <FilterBar ctx={ctx} state={filters} onChange={setFilter} sortId={sortId} onSort={(id) => void setLocal('sortId', id)} hiddenId={MEAL_TYPE_FILTER} />
        ) : (
          <div className="h-[3.25rem]" />
        )}
      </div>
      {barFilterCount > 0 && (
        <div className="mt-1 flex items-center justify-between gap-2 px-1">
          <span className="meta font-semibold">{plural(t.filters.activeCount, barFilterCount)}</span>
          <Button size="sm" variant="ghost" onClick={() => resetFiltersExcept(MEAL_TYPE_FILTER)}>
            {t.recipes.filterReset}
          </Button>
        </div>
      )}

      {inboxCount > 0 && !selection && (
        <Link
          to="/import/inbox"
          className="mt-3 flex min-h-12 items-center gap-3 rounded-card bg-accent-soft px-4 py-2 text-accent-strong"
        >
          <Inbox size={22} aria-hidden className="shrink-0" />
          <span className="min-w-0 flex-1 font-semibold">{plural(t.recipes.inboxWaiting, inboxCount)}</span>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold underline">
            {t.recipes.inboxOpen}
            <ChevronRight size={18} aria-hidden />
          </span>
        </Link>
      )}

      {views && views.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={t.recipes.emptyTitle}
          text={inboxCount > 0 ? t.recipes.emptyTextInbox : t.recipes.emptyText}
          action={
            <div className="flex flex-col gap-2">
              <Link to="/import" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-4 font-semibold text-on-accent">
                <Plus size={20} aria-hidden />
                {t.recipes.importRecipeLabel}
              </Link>
              <Link to="/recipes/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-4 font-semibold text-on-accent">
                <PencilLine size={20} aria-hidden />
                {t.recipes.createRecipe}
              </Link>
            </div>
          }
        />
      ) : (
        <div role="tabpanel" aria-labelledby={activeTabs.map((id) => tabDomId('meal', id)).join(' ')}>
          {/* wraps with large system text: "Alle auswählen" moves to the next line */}
          <div className="mt-5 mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-2" aria-live="polite">
            <span className="meta flex items-center gap-2 font-semibold">
              {/* icon only, so counter and "Alle auswählen" fit in one line on 360 px (decision 169) */}
              {selection && <IconButton icon={X} label={t.recipes.selectionCancel} variant="secondary" onClick={() => setSelection(null)} />}
              {selection ? plural(t.recipes.selectionCount, selection.size) : views ? plural(t.recipes.resultCount, result.length) : t.recipes.loadingList}
            </span>
            {selection ? (
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelection(allSelected ? new Set() : new Set(result.map((v) => v.recipe.id)))}>
                {allSelected ? t.recipes.selectNone : t.recipes.selectAll}
              </Button>
            ) : (
              <Button size="sm" variant="ghost" icon={ListChecks} onClick={() => setSelection(new Set())} disabled={result.length === 0}>
                {t.recipes.select}
              </Button>
            )}
          </div>

          {listResult?.similar && (
            <div className="mb-3">
              <Notice>{t.recipes.searchSimilar}</Notice>
            </div>
          )}

          {views && result.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={t.recipes.noResults}
              text={t.recipes.noResultsText}
              action={
                hasFilter && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      resetFilters();
                      setQuery('');
                    }}
                  >
                    {t.recipes.filterReset}
                  </Button>
                )
              }
            />
          ) : (
            <VirtualList
              items={result}
              columns={grid ? 2 : 1}
              rowHeight={rowHeightFor(layout)}
              gap={rowGapFor(layout)}
              getKey={(v) => v.recipe.id}
              renderItem={(v) => (
                <RecipeRow
                  view={v}
                  layout={layout}
                  cuisineLabel={v.recipe.cuisine ? cuisineLabels.get(v.recipe.cuisine) : undefined}
                  selecting={!!selection}
                  selected={selection?.has(v.recipe.id) ?? false}
                  onToggleSelect={() => toggle(v.recipe.id)}
                  onLongPress={() => setSelection(new Set([v.recipe.id]))}
                />
              )}
            />
          )}
        </div>
      )}

      {selection && (
        <BottomBar>
          {/* basis-0: with large text the words wrap and the bin stays beside it (decision 247) */}
          <Button size="lg" block className="basis-0" disabled={selection.size === 0} onClick={() => setPickOpen(true)}>
            {t.recipes.selectionAdd}
          </Button>
          {/* icon only: with a text label both buttons do not fit side by side on a phone */}
          <Button
            size="lg"
            variant="danger"
            icon={Trash2}
            aria-label={t.recipes.selectionDelete}
            title={t.recipes.selectionDelete}
            disabled={selection.size === 0}
            onClick={() => setToDelete([...selection])}
          />
        </BottomBar>
      )}

      <AddToCollectionSheet open={pickOpen} onClose={() => setPickOpen(false)} recipeIds={[...(selection ?? [])]} onDone={() => setSelection(null)} />

      <ConfirmDialog
        open={!!toDelete}
        danger
        title={plural(t.recipes.selectionDeleteTitle, toDelete?.length ?? 0)}
        text={plural(t.recipes.selectionDeleteText, toDelete?.length ?? 0)}
        confirmLabel={t.common.delete}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          const ids = toDelete ?? [];
          setSelection(null);
          void (async () => {
            await deleteRecipes(ids);
            // Images stay until the recipes are deleted for good ("Zuletzt gelöscht", decision 69).
            toast(plural(t.recipes.selectionDeleted, ids.length), {
              durationMs: 8000,
              action: {
                label: t.common.undo,
                onClick: () => void restoreRecipes(ids).then(() => toast(plural(t.recipes.selectionRestored, ids.length))),
              },
            });
          })();
        }}
      />

    </Page>
  );
}
