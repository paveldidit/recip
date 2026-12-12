import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Dices, ChefHat, SearchX } from 'lucide-react';
import type { RecipeView } from '@recip/shared';
import { fmt, formatMinutes, plural, t } from '../../i18n';
import { resetFilters } from '../../services/filter-state';
import { rollRandom, setPreferLongNotCooked, useFilteredViews, usePreferLongNotCooked, useRandomPickId } from '../../services/random';
import { useCuisines } from '../../services/settings';
import { Button, DietBadge, EmptyState, Page, PageHeader, RecipeImage, Toggle, cx } from '../../ui';
import { FilterChips } from '../../ui/FilterChips';

const ROLL_MS = 700;
const TICK_MS = 85;

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

export default function RandomPage() {
  const navigate = useNavigate();
  const data = useFilteredViews();
  const prefer = usePreferLongNotCooked();
  const pickId = useRandomPickId();
  const cuisines = useCuisines();
  const [shuffleTitle, setShuffleTitle] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearInterval(id));
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);
  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const pool = data?.filtered ?? [];
  const current = pool.find((v) => v.recipe.id === pickId);
  const rolling = shuffleTitle !== null;

  const roll = useCallback(() => {
    if (!data || data.filtered.length === 0 || rolling) return;
    const reveal = () => {
      rollRandom(data.filtered, prefer);
      setShuffleTitle(null);
      if (!prefersReducedMotion()) {
        requestAnimationFrame(() =>
          cardRef.current?.animate(
            [
              { transform: 'scale(0.92) rotate(-2deg)', opacity: 0.2 },
              { transform: 'scale(1.03) rotate(0.6deg)', opacity: 1, offset: 0.65 },
              { transform: 'scale(1) rotate(0deg)', opacity: 1 },
            ],
            { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
          ),
        );
      }
    };
    if (prefersReducedMotion() || data.filtered.length === 1) {
      reveal();
      return;
    }
    const titles = data.filtered.map((v) => v.recipe.title);
    const next = () => titles[Math.floor(Math.random() * titles.length)]!;
    setShuffleTitle(next());
    timers.current.push(window.setInterval(() => setShuffleTitle(next()), TICK_MS));
    timers.current.push(
      window.setTimeout(() => {
        clearTimers();
        reveal();
      }, ROLL_MS),
    );
  }, [data, prefer, rolling, clearTimers]);

  const cuisineLabel = (v: RecipeView) => cuisines?.find((c) => c.id === v.recipe.cuisine)?.label;

  let body;
  if (!data) {
    body = <div className="h-72 animate-pulse rounded-card bg-surface" aria-busy="true" />;
  } else if (data.all.length === 0) {
    body = <EmptyState icon={ChefHat} title={t.random.emptyNoRecipesTitle} text={t.random.emptyNoRecipesText} />;
  } else if (data.filtered.length === 0) {
    body = (
      <EmptyState
        icon={SearchX}
        title={t.random.emptyNoMatchTitle}
        text={t.random.emptyNoMatchText}
        action={<Button variant="secondary" onClick={resetFilters}>{t.random.resetFilters}</Button>}
      />
    );
  } else if (rolling) {
    body = (
      <div className="flex min-h-72 flex-col items-center justify-center gap-4 rounded-card bg-accent-soft px-6 py-10 text-center" role="status" aria-label={t.random.rolling}>
        <Dices size={44} strokeWidth={1.6} className="animate-spin text-accent-strong" aria-hidden />
        <p className="section-title line-clamp-2 text-accent-strong">{shuffleTitle}</p>
      </div>
    );
  } else if (current) {
    const r = current.recipe;
    const minutes = r.totalTimeMin ?? r.prepTimeMin;
    const cuisine = cuisineLabel(current);
    body = (
      <div ref={cardRef} className="overflow-hidden rounded-card border border-border bg-bg shadow-sm">
        <Link to={`/recipes/${r.id}`} aria-label={`${t.random.view}: ${r.title}`} className="block">
          <RecipeImage recipe={r} variant="full" className="aspect-[16/10] w-full" rounded={false} />
        </Link>
        <div className="space-y-2 p-4">
          <h2 className="page-title !text-[1.5rem]">
            <Link to={`/recipes/${r.id}`}>{r.title}</Link>
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <DietBadge diet={r.diet} unsure={r.dietUnsure} />
            {minutes !== undefined && (
              <span className="meta inline-flex items-center gap-1">
                <Clock size={14} aria-hidden />
                {formatMinutes(minutes)}
              </span>
            )}
            {cuisine && <span className="meta">{cuisine}</span>}
          </div>
          <p className="meta">
            {current.lastCookedAt ? fmt(t.random.lastCooked, { date: dateFmt.format(new Date(current.lastCookedAt)) }) : t.random.neverCooked}
          </p>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-card bg-accent-soft px-6 py-10 text-center">
        <Dices size={52} strokeWidth={1.5} className="text-accent-strong" aria-hidden />
        <p className="text-accent-strong">{plural(t.random.poolCount, data.filtered.length)}</p>
      </div>
    );
  }

  const canRoll = !!data && data.filtered.length > 0;
  return (
    <Page>
      <PageHeader title={t.random.title} subtitle={t.random.subtitle} />
      <FilterChips className="mb-4" />
      {body}
      {canRoll && (
        <div className={cx('mt-5 gap-3', current && !rolling ? 'grid grid-cols-2' : 'block')}>
          {current && !rolling ? (
            <>
              <Button size="lg" variant="secondary" icon={Dices} onClick={roll}>
                {t.random.again}
              </Button>
              <Button size="lg" onClick={() => navigate(`/recipes/${current.recipe.id}`)}>
                {t.random.view}
              </Button>
            </>
          ) : (
            <Button size="lg" block icon={Dices} onClick={roll} disabled={rolling}>
              {t.random.surprise}
            </Button>
          )}
        </div>
      )}
      {data && data.all.length > 0 && (
        <div className="mt-6 rounded-card bg-surface px-4">
          <Toggle label={t.random.preferLong} description={t.random.preferLongHint} checked={prefer} onChange={(v) => void setPreferLongNotCooked(v)} />
        </div>
      )}
    </Page>
  );
}
