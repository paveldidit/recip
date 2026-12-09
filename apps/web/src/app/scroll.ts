import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** Scroll position per history entry (location.key), kept for the session. */
const KEY = 'recip.scroll';
const positions = new Map<string, number>(Object.entries(readSaved()));

function readSaved(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

function save(): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...positions].slice(-50))));
  } catch {
    /* storage full or blocked: positions stay in memory */
  }
}

/** How long a restore waits for a list that loads after the first render … */
const RESTORE_WAIT_MS = 5000;
/** … and how long it keeps the position once reached, while the page settles. */
const RESTORE_SETTLE_MS = 700;

/** History entry the page currently shows; scroll events are recorded for it. */
let activeKey: string | undefined;
/** URL of that entry: between a link tap and the new page the URL changes first; ignore scrolls then. */
let activeHash = '';
let listening = false;

function listen(): void {
  if (listening) return;
  listening = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    'scroll',
    () => {
      if (activeKey && window.location.hash === activeHash) positions.set(activeKey, window.scrollY);
      clearTimeout(timer);
      timer = setTimeout(save, 300);
    },
    { passive: true },
  );
}

/**
 * New pages start at the top. Going back (or forward) returns to where the page was
 * scrolled, also when the list loads a moment later (U22).
 */
export function useScrollRestoration(): void {
  const { key } = useLocation();
  const type = useNavigationType();

  useLayoutEffect(() => {
    listen();
    // set before scrolling: the scroll events that follow belong to the new page
    activeKey = key;
    activeHash = window.location.hash;
    const y = type === 'POP' ? positions.get(key) : undefined;
    if (!y) {
      window.scrollTo(0, 0);
      return;
    }
    const deadline = performance.now() + RESTORE_WAIT_MS;
    let reachedAt: number | undefined;
    let frame = 0;
    // re-applied every frame: the list loads and settles after the first render
    const tryRestore = () => {
      const now = performance.now();
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
      if (reachedAt === undefined && Math.abs(window.scrollY - y) <= 1) reachedAt = now;
      positions.set(key, y);
      if (now < (reachedAt !== undefined ? reachedAt + RESTORE_SETTLE_MS : deadline)) frame = requestAnimationFrame(tryRestore);
    };
    tryRestore();
    // a touch, wheel or key means the user scrolls by themselves: stop restoring
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    window.addEventListener('touchstart', stop, { once: true, passive: true });
    window.addEventListener('wheel', stop, { once: true, passive: true });
    window.addEventListener('keydown', stop, { once: true });
    return () => {
      stop();
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('keydown', stop);
    };
  }, [key, type]);
}
