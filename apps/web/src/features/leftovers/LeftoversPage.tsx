import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Carrot, Check, ChefHat, SearchX, ShoppingBasket } from 'lucide-react';
import type { IngredientCatalog } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { useCatalog } from '../../services/catalog';
import { activeFilterCount } from '../../domain/filters';
import { resetFilters, useFilterState } from '../../services/filter-state';
import { addMissingToShopping, resolveLeftoverInput, useLeftoverMatches, type LeftoverMatch } from '../../services/leftovers';
import { Button, Chip, DietBadge, EmptyState, Page, PageHeader, RecipeImage, Section, toast } from '../../ui';
import { FilterChips } from '../../ui/FilterChips';
import { SuggestInput, type Suggestion } from '../../ui/SuggestInput';
import { AiIdeas } from './AiIdeas';

export default function LeftoversPage() {
  const catalog = useCatalog();
  const [ids, setIds] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const data = useLeftoverMatches(ids);
  const filtered = activeFilterCount(useFilterState().filters) > 0;

  const suggestions: Suggestion[] = useMemo(() => {
    if (!catalog || !text.trim()) return [];
    return catalog
      .search(text, 12)
      .filter((i) => !ids.includes(i.id))
      .slice(0, 6)
      .map((i) => ({ id: i.id, label: i.name }));
  }, [catalog, text, ids]);

  const add = (id: string) => {
    const name = catalog?.get(id)?.name ?? id;
    if (ids.includes(id)) setMessage(fmt(t.leftovers.alreadyAdded, { name }));
    else {
      setIds((cur) => [...cur, id]);
      setMessage(null);
    }
    setText('');
  };

  /** Typed text, possibly a list ("reis, hähnchen und eier"): adds every part the catalog knows. */
  const submit = (raw: string) => {
    if (!catalog) return;
    const { found, unknown } = resolveLeftoverInput(raw, catalog, suggestions[0]?.id);
    const fresh = found.filter((id) => !ids.includes(id));
    if (fresh.length) setIds((cur) => [...cur, ...fresh]);
    if (unknown.length) {
      setMessage(fmt(t.leftovers.unknown, { text: unknown.join(', ') }));
      setText(unknown.join(', '));
    } else if (found.length && !fresh.length) {
      setMessage(fmt(t.leftovers.alreadyAdded, { name: found.map((id) => catalog.get(id)?.name ?? id).join(', ') }));
      setText('');
    } else {
      setMessage(null);
      setText('');
    }
  };

  const nameOf = (id: string) => catalog?.get(id)?.name ?? id;

  return (
    <Page>
      <PageHeader title={t.leftovers.title} subtitle={t.leftovers.subtitle} />
      <SuggestInput
        value={text}
        onChange={(v) => {
          setText(v);
          setMessage(null);
        }}
        onSubmit={submit}
        onPick={(s) => add(s.id)}
        suggestions={suggestions}
        placeholder={t.leftovers.inputPlaceholder}
        label={t.leftovers.inputLabel}
        submitLabel={t.leftovers.inputLabel}
        message={message}
        emptyText={t.leftovers.noSuggestions}
      />

      {ids.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {ids.map((id) => (
            <Chip key={id} active removable aria-label={fmt(t.leftovers.removeIngredient, { name: nameOf(id) })} onClick={() => setIds((cur) => cur.filter((x) => x !== id))}>
              {nameOf(id)}
            </Chip>
          ))}
          {ids.length > 1 && (
            <button type="button" className="min-h-9 px-2 text-sm font-semibold text-muted underline" onClick={() => setIds([])}>
              {t.leftovers.clearAll}
            </button>
          )}
        </div>
      )}

      <FilterChips className="mt-4" />

      <Section title={ids.length > 0 && data && data.matches.length > 0 ? t.leftovers.resultsTitle : undefined} className="mt-2">
        {!data || !catalog ? (
          <div className="h-32 animate-pulse rounded-card bg-surface" aria-busy="true" />
        ) : !data.hasRecipes ? (
          <EmptyState icon={ChefHat} title={t.leftovers.emptyNoRecipesTitle} text={t.leftovers.emptyNoRecipesText} />
        ) : ids.length === 0 ? (
          <EmptyState icon={Carrot} title={t.leftovers.emptyStartTitle} text={t.leftovers.emptyStartText} />
        ) : data.matches.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t.leftovers.emptyNoResultTitle}
            text={filtered ? t.leftovers.emptyNoResultFiltered : t.leftovers.emptyNoResultText}
            action={filtered && <Button variant="secondary" onClick={resetFilters}>{t.leftovers.resetFilters}</Button>}
          />
        ) : (
          <ul className="space-y-3">
            {data.matches.map((m) => (
              <li key={m.recipe.id}>
                <ResultCard match={m} catalog={catalog} total={ids.length} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <AiIdeas ingredients={ids.map(nameOf)} />
    </Page>
  );
}

function ResultCard({ match, catalog, total }: { match: LeftoverMatch; catalog: IngredientCatalog; total: number }) {
  const names = (list: string[]) => list.map((id) => catalog.get(id)?.name ?? id).join(', ');
  const r = match.recipe;
  return (
    <article className="overflow-hidden rounded-card border border-border bg-bg">
      <Link to={`/recipes/${r.id}`} className="flex gap-3 p-3 active:bg-surface">
        <RecipeImage recipe={r} className="h-20 w-20 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-bold leading-snug">{r.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <DietBadge diet={r.diet} unsure={r.dietUnsure} />
            <span className="meta">{plural(t.leftovers.usesShare, total, { used: Math.round(match.coverage * total) })}</span>
          </div>
        </div>
      </Link>
      <div className="space-y-1.5 px-4 pb-3 text-[0.95rem]">
        <p className="flex items-start gap-1.5">
          <Check size={18} strokeWidth={2.5} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <span>
            <span className="text-muted">{t.leftovers.used}: </span>
            <span className="font-semibold">{names(match.used)}</span>
          </span>
        </p>
        {match.missing.length > 0 ? (
          <p className="pl-[26px]">
            <span className="text-muted">{t.leftovers.missing}: </span>
            <span className="font-semibold">{names(match.missing)}</span>
          </p>
        ) : (
          <p className="meta pl-[26px]">{t.leftovers.nothingMissing}</p>
        )}
      </div>
      {match.missing.length > 0 && (
        <div className="border-t border-divider p-3">
          <Button
            variant="secondary"
            block
            icon={ShoppingBasket}
            onClick={async () => {
              const n = await addMissingToShopping(match);
              toast(plural(t.leftovers.addedToShopping, n));
            }}
          >
            {t.leftovers.addMissing}
          </Button>
        </div>
      )}
    </article>
  );
}
