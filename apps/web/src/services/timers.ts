import { useEffect, useState } from 'react';
import { createStore } from './store';
import { pauseTimer, resumeTimer, startTimer, tickTimers, type CookTimer } from './cook-timers';

/**
 * Cooking timers for the whole app (decision 70): they keep running when the
 * cooking mode is left and are shown in a bar on every page. Kept in
 * localStorage, so they also survive a reload or an app restart. Times are
 * absolute timestamps, so nothing is lost while the app is in the background.
 */
export interface AppTimer extends CookTimer {
  recipeId: string;
  recipeTitle: string;
}

const STORAGE_KEY = 'recip.timers';

function load(): AppTimer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as AppTimer[]) : [];
  } catch {
    return [];
  }
}

const timerStore = createStore<AppTimer[]>(load());

function save(next: AppTimer[]) {
  timerStore.set(next);
  try {
    if (next.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode – timers still work until the page is closed */
  }
}

export function getTimers(): AppTimer[] {
  return timerStore.get();
}

export function useTimers(): AppTimer[] {
  return timerStore.use();
}

export function startAppTimer(recipe: { id: string; title: string }, label: string, step: number, seconds: number, now = Date.now()): AppTimer {
  const cur = timerStore.get();
  const timer: AppTimer = { ...startTimer(`${now}-${cur.length}`, label, step, seconds, now), recipeId: recipe.id, recipeTitle: recipe.title };
  save([...cur, timer]);
  return timer;
}

/** Pause ↔ resume. */
export function toggleAppTimer(id: string, now = Date.now()): void {
  save(timerStore.get().map((x) => (x.id !== id ? x : x.state === 'running' ? { ...x, ...pauseTimer(x, now) } : { ...x, ...resumeTimer(x, now) })));
}

export function removeAppTimer(id: string): void {
  save(timerStore.get().filter((x) => x.id !== id));
}

/** Removes the finished timers of a recipe (after "Fertig" in the cooking mode). */
export function clearDoneTimers(recipeId: string): void {
  save(timerStore.get().filter((x) => !(x.recipeId === recipeId && x.state === 'done')));
}

/** Marks timers whose time is up as done; returns the ones that just finished. */
export function tickAppTimers(now = Date.now()): AppTimer[] {
  const cur = timerStore.get();
  const r = tickTimers(cur, now);
  if (r.timers === cur) return [];
  save(r.timers as AppTimer[]);
  return r.finished as AppTimer[];
}

/** Current time, refreshed twice a second while `active` (for countdowns). */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const iv = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(iv);
  }, [active]);
  return now;
}

export { formatClock, remainingMs, alertTimerDone, primeAudio, isIOS } from './cook-timers';
