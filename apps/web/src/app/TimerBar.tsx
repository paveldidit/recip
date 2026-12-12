import { useEffect, useRef } from 'react';
import { Timer as TimerIcon, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { fmt, plural, t } from '../i18n';
import { alertTimerDone, formatClock, getTimers, remainingMs, removeAppTimer, tickAppTimers, useNow, useTimers, type AppTimer } from '../services/timers';
import { IconButton, cx, toast } from '../ui';

const BAR_HEIGHT = '3.25rem';

/** A finished timer rings again every few seconds until it is dismissed, for at most two minutes (U41). */
export const RING_REPEAT_MS = 5000;
export const RING_FOR_MS = 120_000;

/** Runs the timers app-wide: rings when one is done, wherever the user is (U3, decision 70). */
function useTimerAlerts(active: boolean) {
  const lastRing = useRef(0);
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const now = Date.now();
      const finished = tickAppTimers(now);
      if (finished.length > 0) {
        lastRing.current = now;
        alertTimerDone();
        finished.forEach((f) => toast(fmt(t.cook.timerDoneToast, { label: f.label }), { durationMs: 8000 }));
        return;
      }
      const ringing = getTimers().some((x) => x.state === 'done' && now - x.endsAt < RING_FOR_MS);
      if (ringing && now - lastRing.current >= RING_REPEAT_MS) {
        lastRing.current = now;
        alertTimerDone();
      }
    };
    tick();
    const iv = setInterval(tick, 500);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [active]);
}

/** The timer to show first: finished ones, then the one that rings next. */
function order(timers: AppTimer[], now: number): AppTimer[] {
  const rank = (x: AppTimer) => (x.state === 'done' ? -1 : x.state === 'paused' ? Number.MAX_SAFE_INTEGER : remainingMs(x, now));
  return [...timers].sort((a, b) => rank(a) - rank(b));
}

/**
 * Bar at the top of every page while timers exist. In the cooking mode it only
 * shows the timers of other recipes (the page lists its own).
 */
export function TimerBar() {
  const all = useTimers();
  const { pathname } = useLocation();
  const running = all.some((x) => x.state === 'running');
  useTimerAlerts(running || all.some((x) => x.state === 'done'));
  const now = useNow(running);

  const cookOf = /^\/recipes\/([^/]+)\/cook$/.exec(pathname)?.[1];
  const visible = order(
    all.filter((x) => x.recipeId !== cookOf),
    now,
  );
  const first = visible[0];

  useEffect(() => {
    const root = document.documentElement;
    if (first) root.style.setProperty('--recip-timer-bar', BAR_HEIGHT);
    else root.style.removeProperty('--recip-timer-bar');
    return () => {
      root.style.removeProperty('--recip-timer-bar');
    };
  }, [first]);

  if (!first) return null;
  const done = first.state === 'done';
  return (
    <aside
      aria-label={t.cook.timerBar}
      className={cx('fixed inset-x-0 top-0 z-40 shadow-md', done ? 'bg-highlight text-on-highlight' : 'bg-accent text-on-accent')}
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-3" style={{ height: BAR_HEIGHT }}>
        <Link
          to={`/recipes/${first.recipeId}/cook`}
          aria-label={fmt(t.cook.timerOpen, { title: first.recipeTitle })}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3"
        >
          <TimerIcon size={22} aria-hidden className="shrink-0" />
          <span className="shrink-0 text-lg font-extrabold tabular-nums" role="timer">
            {done ? t.cook.timerDone : formatClock(remainingMs(first, now))}
          </span>
          <span className="min-w-0 truncate text-sm font-semibold">
            {first.recipeTitle} · {first.label}
          </span>
          {visible.length > 1 && <span className="shrink-0 text-sm">{plural(t.cook.timerMore, visible.length - 1)}</span>}
        </Link>
        {done && <IconButton icon={X} label={t.cook.timerDismiss} variant="overlay" onClick={() => removeAppTimer(first.id)} />}
      </div>
    </aside>
  );
}
