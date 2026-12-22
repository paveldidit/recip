import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Pause, Play, Timer as TimerIcon, UtensilsCrossed, X } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { detectTimers, resolveStepImages, type Recipe, type TimerMatch } from '@recip/shared';
import { fmt, plural, t } from '../../../i18n';
import { useCatalog, useIngredientNamer } from '../../../services/catalog';
import { addNote, markCooked, rateRecipe, useRecipe } from '../../../services/recipes';
import { useLocalSetting } from '../../../services/settings';
import { useWakeLock } from '../../../services/wake-lock';
import { prefetchImages } from '../../../services/images';
import { Button, EmptyState, IconButton, PhotoViewer, Stars, StepPhoto, TextArea, cx, toast } from '../../../ui';
import { displayScaledStep, displayStepIngredients, scaleFactor } from '../lib/ingredient-display';
import { longWords } from '../lib/long-words';
import { GuessedMark } from '../components/GuessedMark';
import {
  clearDoneTimers,
  formatClock,
  isIOS,
  primeAudio,
  remainingMs,
  removeAppTimer,
  startAppTimer,
  toggleAppTimer,
  useNow,
  useTimers,
} from '../../../services/timers';

/** The current step survives a reload; the timers live app-wide (services/timers). */
interface Saved {
  step: number;
}
const storageKey = (id: string) => `recip-cook-${id}`;
function load(id: string): Saved {
  try {
    const raw = sessionStorage.getItem(storageKey(id));
    if (raw) return { step: Number((JSON.parse(raw) as Partial<Saved>).step) || 0 };
  } catch {
    /* ignore */
  }
  return { step: 0 };
}

/**
 * The step photo takes the room left under text, timer buttons and ingredients (decision 215).
 * Below this height (px) a small thumbnail beside the text replaces it.
 */
const MIN_PHOTO_HEIGHT = 96;
/** Gap between the photo and the text (`mb-4`). */
const PHOTO_GAP = 16;

/** Step text with the detected durations highlighted. */
function StepText({ text, matches }: { text: string; matches: TimerMatch[] }) {
  const parts: ReactNode[] = [];
  let pos = 0;
  matches.forEach((m, i) => {
    parts.push(text.slice(pos, m.start));
    parts.push(
      <mark key={i} className="rounded-chip bg-accent-soft px-1 text-accent-strong">
        {m.text}
      </mark>,
    );
    pos = m.end;
  });
  parts.push(text.slice(pos));
  return <>{parts}</>;
}

export default function CookModePage() {
  const { id } = useParams();
  const recipe = useRecipe(id);
  const navigate = useNavigate();
  if (recipe === null) {
    return (
      <main className="mx-auto max-w-2xl px-5 pt-10">
        <EmptyState icon={UtensilsCrossed} title={t.recipes.notFound} action={<Button onClick={() => navigate('/')}>{t.common.toHome}</Button>} />
      </main>
    );
  }
  if (!recipe) return <main className="min-h-dvh" aria-busy="true" />;
  return <Cooking recipe={recipe} />;
}

function Cooking({ recipe }: { recipe: Recipe }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const catalog = useCatalog();
  const namer = useIngredientNamer(recipe?.language);
  const keepAwake = useLocalSetting('keepAwake') ?? true;
  useWakeLock(keepAwake);

  const requested = Number(params.get('servings'));
  const servings = requested > 0 ? requested : recipe.servings;
  const factor = scaleFactor(servings, recipe.servings);
  const total = recipe.steps.length;

  const [saved] = useState(() => load(recipe.id));
  const [step, setStep] = useState(Math.min(saved.step, total));
  const allTimers = useTimers();
  const timers = allTimers.filter((x) => x.recipeId === recipe.id);
  const now = useNow(timers.some((x) => x.state === 'running'));
  const touch = useRef<{ x: number; y: number } | undefined>(undefined);
  const finished = step >= total;
  const photos = useMemo(() => resolveStepImages(recipe.steps, recipe.stepImages), [recipe.steps, recipe.stepImages]);
  const photo = finished ? undefined : photos[step];
  const [viewer, setViewer] = useState(false);
  // Photos load on demand: the current one, and the next one ahead so "Weiter" shows it at once.
  useEffect(() => {
    prefetchImages([photos[step + 1]?.image]);
  }, [photos, step]);

  // Text, timer buttons and ingredients come first; the photo gets what is left (decision 215).
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLButtonElement>(null);
  const [photoFits, setPhotoFits] = useState(true);
  useLayoutEffect(() => {
    const box = scrollRef.current;
    const content = contentRef.current;
    if (!photo || !box || !content) return;
    const measure = () => {
      const cs = getComputedStyle(box);
      const inner = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      // the content height without the thumbnail (it narrows the text), so both modes measure the same
      const thumb = thumbRef.current;
      if (thumb) thumb.style.display = 'none';
      const height = content.offsetHeight;
      if (thumb) thumb.style.display = '';
      setPhotoFits(inner - height - PHOTO_GAP >= MIN_PHOTO_HEIGHT);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // next frame: switching to the thumbnail resizes the observed content (no ResizeObserver loop)
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    ro.observe(box);
    ro.observe(content);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [photo, step]);

  // persist (survives a reload while cooking)
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(recipe.id), JSON.stringify({ step } satisfies Saved));
    } catch {
      /* ignore */
    }
  }, [recipe.id, step]);
  // Ringing is done app-wide by app/TimerBar, so leaving the cooking mode loses nothing (U3).

  const go = useCallback((delta: number) => setStep((s) => Math.max(0, Math.min(total, s + delta))), [total]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const lookup = (i: string) => catalog?.get(i);
  const text = displayScaledStep(recipe.steps[step] ?? '', recipe.language, recipe.ingredients, factor, lookup, recipe.steps.slice(0, step));
  const matches = detectTimers(text);
  const stepIngredients = catalog && !finished ? displayStepIngredients(recipe.steps, step, recipe.language, recipe.ingredients, factor, lookup, namer) : [];

  const leave = () => {
    sessionStorage.removeItem(storageKey(recipe.id));
    navigate(`/recipes/${recipe.id}`, { replace: true });
  };
  // Timers keep running after leaving (decision 70), so no question is needed.
  const close = leave;
  const finishCooking = () => {
    clearDoneTimers(recipe.id);
    leave();
  };

  const start = (m: TimerMatch) => {
    primeAudio();
    startAppTimer(recipe, m.text, step, m.seconds);
  };
  const timerFor = (m: TimerMatch) => timers.find((x) => x.step === step && x.durationMs === m.seconds * 1000 && x.state !== 'done');

  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = undefined;
    const c = e.changedTouches[0];
    if (!s || !c) return;
    const dx = c.clientX - s.x;
    const dy = c.clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  return (
    <main className="safe-top mx-auto flex h-dvh max-w-2xl flex-col bg-bg">
      <header className="px-4 pt-3">
        <div className="flex items-center gap-3">
          <IconButton icon={X} label={t.cook.close} variant="secondary" onClick={close} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{recipe.title}</p>
            <p className="meta" aria-live="polite">
              {finished ? t.common.done : fmt(t.cook.stepOf, { n: step + 1, total })} · {plural(t.cook.servingsLine, servings)}
            </p>
          </div>
        </div>
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface"
          role="progressbar"
          aria-label={t.cook.progress}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={Math.min(step + (finished ? 0 : 1), total)}
        >
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${total ? (Math.min(step + 1, total) / total) * 100 : 0}%` }} />
        </div>
      </header>

      {timers.length > 0 && (
        <section aria-label={t.cook.timers} className="mt-3 flex flex-wrap gap-2 px-4">
          {timers.map((tm) => {
            const left = remainingMs(tm, now);
            const done = tm.state === 'done';
            return (
              <div key={tm.id} className={cx('flex min-w-0 grow basis-56 items-center gap-1 rounded-control py-1 pr-1 pl-3', done ? 'bg-highlight text-on-highlight' : 'bg-accent-soft text-accent-strong')}>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="text-lg font-extrabold tabular-nums" role="timer">
                    {done ? t.cook.timerDone : formatClock(left)}
                  </p>
                  <p className="text-xs">{fmt(t.cook.timerStep, { n: tm.step + 1 })} · {tm.label}</p>
                </div>
                {!done && (
                  <IconButton
                    icon={tm.state === 'running' ? Pause : Play}
                    label={tm.state === 'running' ? t.cook.timerPause : t.cook.timerResume}
                    size={44}
                    onClick={() => toggleAppTimer(tm.id)}
                  />
                )}
                <IconButton icon={X} label={t.cook.timerCancel} size={44} onClick={() => removeAppTimer(tm.id)} />
              </div>
            );
          })}
        </section>
      )}
      {timers.some((x) => x.state === 'running') && isIOS() && <p className="meta mt-2 px-4">{t.cook.iosHint}</p>}

      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-4 pb-4"
        onTouchStart={(e) => { const c = e.touches[0]; if (c) touch.current = { x: c.clientX, y: c.clientY }; }}
        onTouchEnd={onTouchEnd}
      >
        {total === 0 ? (
          <EmptyState icon={UtensilsCrossed} title={t.cook.noSteps} />
        ) : finished ? (
          <Finish recipe={recipe} servings={servings} onDone={finishCooking} />
        ) : (
          <>
            {photo && photoFits && (
              <button
                type="button"
                className="relative mb-4 block min-h-0 w-full flex-1 overflow-hidden rounded-card"
                aria-label={t.cook.photoEnlarge}
                aria-haspopup="dialog"
                data-testid="cook-photo"
                onClick={() => setViewer(true)}
              >
                <div className="absolute inset-0">
                  <StepPhoto key={photo.image} photo={photo} variant="large" className="h-full w-full" />
                </div>
              </button>
            )}
            <div ref={contentRef} className="@container flow-root shrink-0">
              {photo && !photoFits && (
                <button
                  ref={thumbRef}
                  type="button"
                  className="float-right mb-2 ml-3 block size-16 overflow-hidden rounded-control"
                  aria-label={t.cook.photoEnlarge}
                  aria-haspopup="dialog"
                  data-testid="cook-photo-thumb"
                  onClick={() => setViewer(true)}
                >
                  <StepPhoto key={photo.image} photo={photo} className="h-full w-full" />
                </button>
              )}
              <p lang={recipe.language} className={cx('text-[1.6rem] leading-snug font-semibold', longWords)}>
                <StepText text={text} matches={matches} />
              </p>
              {step === 0 && total > 1 && <p className="meta mt-3">{t.cook.swipeHint}</p>}
              {matches.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {matches.map((m, i) => {
                    const running = timerFor(m);
                    return (
                      <Button key={i} variant={running ? 'secondary' : 'primary'} icon={TimerIcon} disabled={!!running} aria-label={fmt(t.cook.timerStart, { text: m.text })} onClick={() => start(m)}>
                        {running ? formatClock(remainingMs(running, now)) : fmt(t.cook.timerStart, { text: m.text })}
                      </Button>
                    );
                  })}
                </div>
              )}
              {stepIngredients.length > 0 && (
                <section className="mt-6 clear-right rounded-card bg-surface p-4" aria-label={t.cook.ingredientsForStep}>
                  <h2 className="meta mb-2 font-bold tracking-wide uppercase">{t.cook.ingredientsForStep}</h2>
                  <ul className="space-y-1.5">
                    {stepIngredients.map((d, i) => (
                      // with large text the amount moves below a name that leaves no room beside it (decision 275)
                      <li key={i} className="flex justify-between gap-x-3 text-lg @max-[16rem]:flex-wrap">
                        <span lang={d.renamed ? 'de' : recipe.language} className={cx('@max-[16rem]:min-w-0', longWords)}>
                          {d.name}
                          {/* the recipe's own heading, in the recipe's language also below a German name */}
                          {d.section && <span lang={recipe.language} className="meta block">{d.section}</span>}
                        </span>
                        <span className="ml-auto text-right tabular-nums">
                          <span className="font-bold">{d.quantity}</span>
                          {d.guessed && <GuessedMark />}
                          {d.total && <span className="meta block">{fmt(t.cook.partOf, { total: d.total })}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>
        )}
      </div>

      {!finished && total > 0 && (
        <footer className="safe-bottom flex items-center gap-3 px-4 pt-2">
          {/* in the first step the arrow leads back to the recipe (F18); arrow key and swipe stay without effect there */}
          <IconButton icon={ArrowLeft} label={step === 0 ? t.cook.backToRecipe : t.cook.prev} variant="secondary" size={64} onClick={step === 0 ? leave : () => go(-1)} />
          {/* 64 px high as at normal text size: with large text, timers and a small screen "Weiter" stays on screen (decision 247) */}
          <Button size="lg" block className="min-h-[min(4rem,64px)] text-lg" onClick={() => go(1)}>
            {step === total - 1 ? t.common.done : t.cook.next}
            {step === total - 1 ? <Check size={22} aria-hidden /> : <ArrowRight size={22} aria-hidden />}
          </Button>
        </footer>
      )}
      {finished && total > 0 && (
        <footer className="safe-bottom px-4 pt-2">
          <Button variant="ghost" block onClick={() => go(-1)} icon={ArrowLeft}>
            {t.cook.prev}
          </Button>
        </footer>
      )}

      {/* outside the step area: its swipe handlers must not see touches in the viewer */}
      {photo && viewer && (
        <PhotoViewer photo={photo} label={fmt(t.cook.photoViewer, { n: step + 1 })} closeLabel={t.cook.photoClose} onClose={() => setViewer(false)} />
      )}
    </main>
  );
}

function Finish({ recipe, servings, onDone }: { recipe: Recipe; servings: number; onDone: () => void }) {
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await markCooked(recipe.id, { servings });
    if (stars > 0) await rateRecipe(recipe.id, stars);
    if (note.trim()) await addNote(recipe.id, note);
    toast(t.cook.finishSaved);
    onDone();
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="@container">
        {/* with large text on a narrow phone only as large as its longest word fits (decision 276) */}
        <h1 className="page-title text-[min(1.75rem,17cqi)] break-words">{t.cook.finishTitle}</h1>
        <p className="mt-2 text-muted">{t.cook.finishText}</p>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">{t.cook.finishRating}</p>
        <Stars value={stars} size={34} onChange={setStars} />
      </div>
      <TextArea label={t.cook.finishNote} placeholder={t.cook.finishNotePlaceholder} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-col gap-2">
        <Button size="lg" icon={Check} once disabled={busy} onClick={() => void save()}>
          {t.cook.finishMark}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onDone}>
          {t.cook.finishSkip}
        </Button>
      </div>
    </div>
  );
}
