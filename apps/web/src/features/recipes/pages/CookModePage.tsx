import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Pause, Play, Timer as TimerIcon, UtensilsCrossed, X } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { detectTimers, ingredientsForStep, type Recipe, type TimerMatch } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { useCatalog, useIngredientNamer } from '../../../services/catalog';
import { addNote, markCooked, rateRecipe, useRecipe } from '../../../services/recipes';
import { useLocalSetting } from '../../../services/settings';
import { useWakeLock } from '../../../services/wake-lock';
import { Button, ConfirmDialog, EmptyState, IconButton, Stars, TextArea, cx, toast } from '../../../ui';
import { displayIngredient, displayStep, scaleFactor } from '../lib/ingredient-display';
import { GuessedMark } from '../components/GuessedMark';
import {
  alertTimerDone,
  formatClock,
  isIOS,
  pauseTimer,
  primeAudio,
  remainingMs,
  resumeTimer,
  startTimer,
  tickTimers,
  type CookTimer,
} from '../lib/cook-timers';

interface Saved {
  step: number;
  timers: CookTimer[];
}
const storageKey = (id: string) => `recip-cook-${id}`;
function load(id: string): Saved {
  try {
    const raw = sessionStorage.getItem(storageKey(id));
    if (raw) return JSON.parse(raw) as Saved;
  } catch {
    /* ignore */
  }
  return { step: 0, timers: [] };
}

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
  const [timers, setTimers] = useState<CookTimer[]>(saved.timers);
  const [now, setNow] = useState(() => Date.now());
  const [leaveAsk, setLeaveAsk] = useState(false);
  const touch = useRef<{ x: number; y: number } | undefined>(undefined);
  const finished = step >= total;

  // persist (survives a reload while cooking)
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(recipe.id), JSON.stringify({ step, timers } satisfies Saved));
    } catch {
      /* ignore */
    }
  }, [recipe.id, step, timers]);

  // ticking + alerting; also re-evaluates immediately when the app becomes visible again
  const hasRunning = timers.some((x) => x.state === 'running');
  const timersRef = useRef(timers);
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);
  const tick = useCallback(() => {
    const n = Date.now();
    setNow(n);
    const r = tickTimers(timersRef.current, n);
    if (r.timers === timersRef.current) return;
    timersRef.current = r.timers;
    setTimers(r.timers);
    alertTimerDone();
    r.finished.forEach((f) => toast(fmt(t.cook.timerDoneToast, { label: f.label }), { durationMs: 8000 }));
  }, []);
  useEffect(() => {
    if (!hasRunning) return;
    const iv = setInterval(tick, 500);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [hasRunning, tick]);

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

  const text = displayStep(recipe.steps[step] ?? '', recipe.language);
  const matches = detectTimers(text);
  const stepIngredients = catalog && !finished ? ingredientsForStep(text, recipe.ingredients, (i) => catalog.get(i)) : [];

  const leave = () => {
    sessionStorage.removeItem(storageKey(recipe.id));
    navigate(`/recipes/${recipe.id}`, { replace: true });
  };
  const close = () => (timers.some((x) => x.state !== 'done') ? setLeaveAsk(true) : leave());

  const start = (m: TimerMatch) => {
    primeAudio();
    const n = Date.now();
    setNow(n);
    setTimers((cur) => [...cur, startTimer(`${n}-${cur.length}`, m.text, step, m.seconds, n)]);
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
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col bg-bg" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <header className="px-4 pt-3">
        <div className="flex items-center gap-3">
          <IconButton icon={X} label={t.cook.close} variant="secondary" onClick={close} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{recipe.title}</p>
            <p className="meta" aria-live="polite">
              {finished ? t.common.done : fmt(t.cook.stepOf, { n: step + 1, total })} · {fmt(t.cook.servingsLine, { n: servings })}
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
        <section aria-label={t.cook.timers} className="mt-3 flex gap-2 overflow-x-auto px-4 no-scrollbar">
          {timers.map((tm) => {
            const left = remainingMs(tm, now);
            const done = tm.state === 'done';
            return (
              <div key={tm.id} className={cx('flex shrink-0 items-center gap-1 rounded-control py-1 pr-1 pl-3', done ? 'bg-highlight text-on-highlight' : 'bg-accent-soft text-accent-strong')}>
                <div className="leading-tight">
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
                    onClick={() => setTimers((cur) => cur.map((x) => (x.id === tm.id ? (x.state === 'running' ? pauseTimer(x, Date.now()) : resumeTimer(x, Date.now())) : x)))}
                  />
                )}
                <IconButton icon={X} label={t.cook.timerCancel} size={44} onClick={() => setTimers((cur) => cur.filter((x) => x.id !== tm.id))} />
              </div>
            );
          })}
        </section>
      )}
      {timers.some((x) => x.state === 'running') && isIOS() && <p className="meta mt-2 px-4">{t.cook.iosHint}</p>}

      <div className="flex-1 overflow-y-auto px-5 pt-6 pb-4" onTouchStart={(e) => { const c = e.touches[0]; if (c) touch.current = { x: c.clientX, y: c.clientY }; }} onTouchEnd={onTouchEnd}>
        {total === 0 ? (
          <EmptyState icon={UtensilsCrossed} title={t.cook.noSteps} />
        ) : finished ? (
          <Finish recipe={recipe} servings={servings} onDone={leave} />
        ) : (
          <>
            <p className="text-[1.6rem] leading-snug font-semibold">
              <StepText text={text} matches={matches} />
            </p>
            {matches.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {matches.map((m, i) => {
                  const running = timerFor(m);
                  return (
                    <Button key={i} variant="secondary" icon={TimerIcon} disabled={!!running} aria-label={fmt(t.cook.timerStart, { text: m.text })} onClick={() => start(m)}>
                      {running ? formatClock(remainingMs(running, now)) : m.text}
                    </Button>
                  );
                })}
              </div>
            )}
            {stepIngredients.length > 0 && (
              <section className="mt-6 rounded-card bg-surface p-4" aria-label={t.cook.ingredientsForStep}>
                <h2 className="meta mb-2 font-bold tracking-wide uppercase">{t.cook.ingredientsForStep}</h2>
                <ul className="space-y-1.5">
                  {stepIngredients.map((ing, i) => {
                    const d = displayIngredient(ing, factor, namer);
                    return (
                      <li key={i} className="flex justify-between gap-3 text-lg">
                        <span>{d.name}</span>
                        <span className="text-right font-bold tabular-nums">
                          {d.quantity}
                          {d.guessed && <GuessedMark />}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      {!finished && total > 0 && (
        <footer className="safe-bottom flex items-center gap-3 px-4 pt-2">
          <IconButton icon={ArrowLeft} label={t.cook.prev} variant="secondary" size={64} disabled={step === 0} onClick={() => go(-1)} />
          <Button size="lg" block className="min-h-16 text-lg" onClick={() => go(1)}>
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

      <ConfirmDialog open={leaveAsk} title={t.cook.closeConfirmTitle} text={t.cook.closeConfirmText} confirmLabel={t.cook.close} danger onClose={() => setLeaveAsk(false)} onConfirm={leave} />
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
      <div>
        <h1 className="page-title">{t.cook.finishTitle}</h1>
        <p className="mt-2 text-muted">{t.cook.finishText}</p>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">{t.cook.finishRating}</p>
        <Stars value={stars} size={34} onChange={setStars} />
      </div>
      <TextArea label={t.cook.finishNote} placeholder={t.cook.finishNotePlaceholder} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-col gap-2">
        <Button size="lg" icon={Check} disabled={busy} onClick={() => void save()}>
          {t.cook.finishMark}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onDone}>
          {t.cook.finishSkip}
        </Button>
      </div>
    </div>
  );
}
