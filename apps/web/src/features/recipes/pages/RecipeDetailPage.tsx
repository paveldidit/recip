import { useState } from 'react';
import { ArrowLeft, CalendarPlus, Clock, ExternalLink, FolderPlus, Leaf, MoreHorizontal, Pencil, Share2, ShoppingBasket, Star, Trash2, UtensilsCrossed, ChefHat, Sparkles } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { normalizeTags, resolveStepImages } from '@recip/shared';
import { fmt, formatMinutes, plural, t } from '../../../i18n';
import { useCollections, useRecipeCollectionIds } from '../../../services/collections';
import { deleteRecipe, restoreRecipe, setFavorite, useRecipeView } from '../../../services/recipes';
import { useCatalog, useIngredientNamer } from '../../../services/catalog';
import { setLocal, useLocalSetting } from '../../../services/settings';
import { formatRecipeShareText, shareText } from '../../../services/share';
import { useCuisines } from '../../../services/settings';
import { useWakeLock, wakeLockSupported } from '../../../services/wake-lock';
import { Badge, Button, CheckCircle, ConfirmDialog, EmptyState, IconButton, Page, RecipeImage, Section, Sheet, StepPhoto, Stepper, Toggle, cx, toast } from '../../../ui';
import { BottomBar } from '../../../ui/BottomBar';
import { StatTile } from '../../../ui/Tiles';
import { RecipeCollectionsSheet } from '../../collections/CollectionSheets';
import { AddToPlanSheet } from '../../meal-plan/AddToPlanSheet';
import { CookedSection, NotesSection, RatingsSection } from '../components/DetailSections';
import { ShoppingSheet } from '../components/ShoppingSheet';
import { SubstituteSheet } from '../components/SubstituteSheet';
import { useAiCapability } from '../../../services/ai';
import { displayIngredient, displayScaledSteps, groupIngredients, scaleFactor } from '../lib/ingredient-display';
import { longWords } from '../lib/long-words';
import { GuessedMark } from '../components/GuessedMark';
import { formatRating } from '../components/RecipeRow';

/** Overlay buttons on the photo: shadow plus a thin ring in the text colour, visible on bright and dark photos (F9). */
const heroButton = 'shadow-md ring-1 ring-text/15';

export default function RecipeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const view = useRecipeView(id);
  const cuisines = useCuisines(true);
  const keepAwake = useLocalSetting('keepAwake') ?? true;
  const collections = useCollections();
  const collectionIds = useRecipeCollectionIds(id) ?? [];
  const namer = useIngredientNamer(view?.recipe.language);
  const catalog = useCatalog();
  const [servingsOverride, setServings] = useState<number | undefined>();
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [collOpen, setCollOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const canSubstitute = useAiCapability('substitutions');
  useWakeLock(keepAwake && !!view);

  if (view === null) {
    return (
      <Page>
        <div className="pt-5">
          <IconButton icon={ArrowLeft} label={t.common.back} variant="secondary" onClick={() => navigate('/')} />
        </div>
        <EmptyState icon={UtensilsCrossed} title={t.recipes.notFound} action={<Button onClick={() => navigate('/')}>{t.common.toHome}</Button>} />
      </Page>
    );
  }
  if (!view) return <Page><div aria-busy="true" /></Page>;

  const { recipe } = view;
  const servings = servingsOverride ?? recipe.servings;
  const factor = scaleFactor(servings, recipe.servings);
  const time = recipe.totalTimeMin ?? recipe.prepTimeMin;
  const cuisine = cuisines?.find((c) => c.id === recipe.cuisine)?.label;
  const groups = groupIngredients(recipe.ingredients);
  const stepPhotos = resolveStepImages(recipe.steps, recipe.stepImages);
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0 ? navigate(-1) : navigate('/');
  const myCollections = (collections ?? []).filter((c) => collectionIds.includes(c.id));

  const share = async (ingredientsOnly: boolean) => {
    setShareOpen(false);
    const r = await shareText(recipe.title, formatRecipeShareText(recipe, { servings, ingredientsOnly }));
    if (r === 'copied') toast(t.recipes.shareCopied);
    if (r === 'failed') toast(t.recipes.shareFailed, { tone: 'error' });
  };

  return (
    // the photo runs under the status bar; only an open timer bar pushes it down (F9)
    <Page padded={false} className="pt-[var(--recip-timer-bar,0px)]!">
      <div data-testid="recipe-hero" className="relative overflow-hidden rounded-b-[28px]">
        <RecipeImage recipe={recipe} variant="full" rounded={false} className="aspect-[4/3] w-full" />
        {/* darkens the top a little so the buttons and the status bar stay readable on bright photos */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[calc(env(safe-area-inset-top)+6rem)] bg-linear-to-b from-black/35 to-transparent" />
        <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] flex items-center justify-between">
          <IconButton icon={ArrowLeft} label={t.common.back} variant="overlay" className={heroButton} onClick={back} />
          <div className="flex gap-2">
            <IconButton
              icon={Star}
              label={view.isFavorite ? t.recipes.favoriteRemove : t.recipes.favoriteAdd}
              variant="overlay"
              active={view.isFavorite}
              aria-pressed={view.isFavorite}
              className={cx(heroButton, view.isFavorite && '[&_svg]:fill-accent')}
              onClick={() => void setFavorite(recipe.id, !view.isFavorite)}
            />
            <IconButton icon={Share2} label={t.recipes.share} variant="overlay" className={heroButton} onClick={() => setShareOpen(true)} />
            <IconButton icon={MoreHorizontal} label={t.recipes.more} variant="overlay" className={heroButton} onClick={() => setMoreOpen(true)} />
          </div>
        </div>
      </div>

      <div className="px-5">
        {/* a long word breaks with large text, with a hyphen in the language of the recipe (decisions 247, 276) */}
        <div className="@container mt-5">
          <h1 lang={recipe.language} className={cx('page-title', longWords)}>{recipe.title}</h1>
        </div>
        {(cuisine || recipe.description) && (
          <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">{recipe.description ?? cuisine}</p>
        )}
        <Link
          to={`/recipes/${recipe.id}/edit`}
          state={{ fromDetail: true }}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-control bg-surface px-4 text-[0.95rem] font-semibold active:brightness-95"
        >
          <Pencil size={18} aria-hidden />
          {t.recipes.edit}
        </Link>

        {/* three tiles in a row on every phone at normal text size; with large text they wrap (decisions 247, 255):
            each tile is at least as wide as its content, below 400 px the gap is smaller */}
        <div className="mt-4 flex flex-wrap gap-2 max-[400px]:gap-1.5">
          <StatTile label={t.recipes.statTime} icon={Clock}>
            {time ? formatMinutes(time) : t.recipes.statNone}
          </StatTile>
          <StatTile label={t.recipes.statDiet} icon={Leaf}>
            {recipe.dietUnsure ? t.diet.unsureShort : t.diet[recipe.diet]}
          </StatTile>
          <StatTile label={t.recipes.statRating} icon={Star}>
            {view.avgRating !== undefined ? `Ø ${formatRating(view.avgRating)}` : t.recipes.statNone}
          </StatTile>
        </div>

        <Section
          title={t.recipes.ingredients}
          className="mt-3"
          action={
            <Stepper
              label={t.recipes.servingsLabel}
              value={servings}
              onChange={setServings}
              format={(n) => plural(t.common.servings, n)}
            />
          }
        >
          {recipe.ingredients.length === 0 && <p className="text-muted">{t.recipes.ingredientsEmpty}</p>}
          {recipe.ingredients.some((i) => i.amountUncertain && i.amount !== undefined) && (
            <p role="note" className="mb-2 rounded-control bg-warning-soft p-3 text-sm text-warning">
              {t.recipes.amountGuessedHint}
            </p>
          )}
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.group && <h3 className="meta mt-4 mb-1 font-bold tracking-wide uppercase">{g.group}</h3>}
              <ul className="@container divide-y divide-divider">
                {g.items.map(({ item, index }) => {
                  const d = displayIngredient(item, factor, namer, { lookup: (id) => catalog?.get(id), language: recipe.language });
                  const done = checked.has(index);
                  return (
                    <li key={index}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left"
                        onClick={() =>
                          setChecked((s) => {
                            const next = new Set(s);
                            if (next.has(index)) next.delete(index);
                            else next.add(index);
                            return next;
                          })
                        }
                      >
                        <CheckCircle checked={done} size={26} />
                        <span className={cx('min-w-0 flex-1', longWords, done && 'text-muted line-through')}>
                          <span lang={d.renamed ? 'de' : recipe.language}>{d.name}</span>
                          {d.note && <span lang={recipe.language} className="text-muted">, {d.note}</span>}
                          {d.optional && <Badge tone="neutral" className="ml-2 align-middle">{t.recipes.optionalMark}</Badge>}
                        </span>
                        <span className={cx('shrink-0 text-right font-bold tabular-nums', done && 'text-muted')}>
                          {d.quantity}
                          {d.guessed && <GuessedMark />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </Section>

        <Section title={t.recipes.steps}>
          {recipe.steps.length === 0 && <p className="text-muted">{t.recipes.stepsEmpty}</p>}
          <ol className="@container space-y-4">
            {displayScaledSteps(recipe.steps, recipe.language, recipe.ingredients, factor, (id) => catalog?.get(id)).map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent-strong" aria-hidden>
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p lang={recipe.language} className={cx('leading-relaxed', longWords)}>
                    <span className="sr-only">{fmt('{n}.', { n: i + 1 })} </span>
                    {s}
                  </p>
                  {stepPhotos[i] && <StepPhoto photo={stepPhotos[i]} lazy className="mt-2 aspect-[4/3] w-full max-w-sm rounded-image" />}
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <RatingsSection recipeId={recipe.id} />
        <NotesSection recipeId={recipe.id} />
        <CookedSection recipeId={recipe.id} servings={servings} />

        {(recipe.sourceName || recipe.sourceUrl) && (
          <Section title={t.recipes.source}>
            {recipe.sourceUrl ? (
              <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent-strong underline">
                <ExternalLink size={18} aria-hidden />
                {recipe.sourceName ?? t.recipes.sourceOpen}
              </a>
            ) : (
              <p>{recipe.sourceName}</p>
            )}
          </Section>
        )}

        {recipe.tags.length > 0 && (
          <Section title={t.recipes.tags}>
            <ul className="flex flex-wrap gap-2">
              {normalizeTags(recipe.tags).map((tag) => (
                <li key={tag}>
                  <Badge tone="neutral" className="px-3 py-1.5 text-sm">{tag}</Badge>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section
          title={t.recipes.collections}
          action={<Button size="sm" variant="ghost" icon={FolderPlus} onClick={() => setCollOpen(true)}>{t.recipes.collectionsAdd}</Button>}
        >
          {myCollections.length === 0 ? (
            <p className="meta">{t.recipes.collectionsNone}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {myCollections.map((c) => (
                <li key={c.id}>
                  <Link to={`/collections/${c.id}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-chip bg-accent-soft px-3 text-sm font-semibold text-accent-strong">
                    {c.emoji} {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
      <BottomBar bare>
        <button
          type="button"
          aria-label={t.recipes.shoppingButton}
          className="flex min-h-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-control bg-bg px-2.5 text-text shadow-lg ring-1 shadow-black/10 ring-border active:brightness-95"
          onClick={() => setShopOpen(true)}
        >
          <ShoppingBasket size={22} aria-hidden />
          <span className="text-[12px] leading-[14px] font-semibold">{t.recipes.shoppingButtonShort}</span>
        </button>
        <Link
          to={`/recipes/${recipe.id}/cook?servings=${servings}`}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-control bg-accent px-6 text-base font-bold text-on-accent shadow-lg shadow-black/10 active:brightness-95"
        >
          <ChefHat size={22} aria-hidden />
          {t.recipes.cookNow}
        </Link>
      </BottomBar>

      <ShoppingSheet open={shopOpen} onClose={() => setShopOpen(false)} recipe={recipe} servings={servings} />
      {canSubstitute && <SubstituteSheet open={subOpen} onClose={() => setSubOpen(false)} recipe={recipe} />}
      <RecipeCollectionsSheet open={collOpen} onClose={() => setCollOpen(false)} recipeId={recipe.id} />
      <AddToPlanSheet open={planOpen} onClose={() => setPlanOpen(false)} recipeId={recipe.id} servings={servings} />

      <Sheet open={shareOpen} onClose={() => setShareOpen(false)} title={t.recipes.shareTitle}>
        <div className="flex flex-col gap-2 pb-4">
          <Button variant="secondary" size="lg" icon={Share2} onClick={() => void share(false)}>{t.recipes.shareFull}</Button>
          <Button variant="secondary" size="lg" icon={ShoppingBasket} onClick={() => void share(true)}>{t.recipes.shareIngredientsOnly}</Button>
        </div>
      </Sheet>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={t.recipes.more}>
        <div className="flex flex-col pb-4">
          <Link to={`/recipes/${recipe.id}/edit`} state={{ fromDetail: true }} className="flex min-h-14 items-center gap-3 font-semibold">
            <Pencil size={22} aria-hidden />
            {t.recipes.edit}
          </Link>
          <button type="button" className="flex min-h-14 items-center gap-3 text-left font-semibold" onClick={() => { setMoreOpen(false); setCollOpen(true); }}>
            <FolderPlus size={22} aria-hidden />
            {t.recipes.collectionsAdd}
          </button>
          <button type="button" className="flex min-h-14 items-center gap-3 text-left font-semibold" onClick={() => { setMoreOpen(false); setPlanOpen(true); }}>
            <CalendarPlus size={22} aria-hidden />
            {t.mealPlan.addFromRecipe}
          </button>
          {canSubstitute && recipe.ingredients.length > 0 && (
            <button type="button" className="flex min-h-14 items-center gap-3 text-left font-semibold" onClick={() => { setMoreOpen(false); setSubOpen(true); }}>
              <Sparkles size={22} aria-hidden />
              {t.ai.substitute}
            </button>
          )}
          {wakeLockSupported() && (
            <Toggle checked={keepAwake} onChange={(v) => void setLocal('keepAwake', v)} label={t.recipes.keepAwake} description={t.recipes.keepAwakeHint} />
          )}
          <button type="button" className="flex min-h-14 items-center gap-3 text-left font-semibold text-danger" onClick={() => { setMoreOpen(false); setDeleting(true); }}>
            <Trash2 size={22} aria-hidden />
            {t.recipes.delete}
          </button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={deleting}
        danger
        title={t.recipes.deleteTitle}
        text={fmt(t.recipes.deleteText, { title: recipe.title })}
        confirmLabel={t.common.delete}
        onClose={() => setDeleting(false)}
        onConfirm={() => {
          void (async () => {
            const id = recipe.id;
            await deleteRecipe(id);
            // Images stay until the recipe is deleted for good ("Zuletzt gelöscht", decision 69).
            toast(t.recipes.deleted, {
              durationMs: 8000,
              action: {
                label: t.common.undo,
                onClick: () => {
                  void restoreRecipe(id).then(() => {
                    toast(t.recipes.restored);
                    navigate(`/recipes/${id}`);
                  });
                },
              },
            });
            navigate('/', { replace: true });
          })();
        }}
      />
    </Page>
  );
}
