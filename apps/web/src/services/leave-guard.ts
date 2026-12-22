import { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate, type BlockerFunction } from 'react-router-dom';

/**
 * Asking before leaving a page with unsaved work, on the page itself (decision 249; follows 58 and 187).
 *
 * - The phone's back gesture: a `CloseWatcher` (Chrome on Android) catches it without any navigation. Where there
 *   is none (iPhone, older browsers) or the page has had no user action yet, an extra history entry with the same
 *   address is pushed while the guard is active: the first back stays on the page and opens the question there.
 * - Navigations inside the app (the arrow at the top, links) ask through `useBlocker`, as before.
 *
 * `leave()` really goes back (one step, or to `fallbackPath` when there is nothing to go back to), `stay()` keeps the
 * page and arms the guard again, `pass(fn)` runs an intended navigation (saved recipe) after removing the extra entry.
 */

/** Marks the extra history entry; the router keeps its own state next to it (`usr`, `key`, `idx`). */
const MARK = 'recipLeaveGuard';

interface CloseWatcherLike {
  onclose: ((event: Event) => void) | null;
  destroy(): void;
}
type CloseWatcherCtor = new () => CloseWatcherLike;

function closeWatcherCtor(): CloseWatcherCtor | undefined {
  return (window as unknown as { CloseWatcher?: CloseWatcherCtor }).CloseWatcher;
}

/** A close watcher only takes the back gesture reliably after a user action on the page. */
function pageHasBeenActive(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua ? ua.hasBeenActive : false;
}

function historyState(): Record<string, unknown> | null {
  const s: unknown = window.history.state;
  return s && typeof s === 'object' ? (s as Record<string, unknown>) : null;
}

/** True while the browser shows the extra entry pushed by the guard. */
export function onGuardEntry(): boolean {
  return historyState()?.[MARK] === true;
}

export interface LeaveGuardOptions {
  /** Something would be lost (a draft, unsaved changes). */
  active: boolean;
  /** Where `leave()` goes when there is no history entry to go back to. */
  fallbackPath: string;
  /** Which navigations to another page ask (default: all). */
  shouldBlock?: BlockerFunction;
}

export interface LeaveGuard {
  /** The question is open. */
  asking: boolean;
  /** Leave the page the way the user wanted; `before` runs first (e.g. discarding the draft). */
  leave: (before?: () => Promise<unknown> | void) => void;
  /** Close the question without leaving; the next back asks again. */
  stay: () => void;
  /** An intended navigation (saved recipe, discarded import): runs `go` without asking, after removing the extra entry. */
  pass: (go: () => void) => void;
}

export function useLeaveGuard({ active, fallbackPath, shouldBlock }: LeaveGuardOptions): LeaveGuard {
  const navigate = useNavigate();
  /** Set once the page is meant to be left: nothing asks anymore. */
  const leaving = useRef(false);
  /** The question was opened by the back gesture (close watcher or extra entry). */
  const [gesture, setGesture] = useState(false);
  const blocker = useBlocker(
    (args) =>
      active && !leaving.current && args.currentLocation.pathname !== args.nextLocation.pathname && (shouldBlock ? shouldBlock(args) : true),
  );
  const blockerRef = useRef(blocker);
  blockerRef.current = blocker;
  const blocked = blocker.state === 'blocked';
  const asking = gesture || blocked;

  const activeRef = useRef(active);
  activeRef.current = active;
  /** We are on the extra entry, pushed at this address. */
  const onEntry = useRef<string | undefined>(undefined);
  /** Runs once a back from the extra entry has arrived (intended navigation, removing the entry). */
  const afterPop = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    if (onGuardEntry()) onEntry.current = window.location.href;
    const onPop = () => {
      const was = onEntry.current;
      onEntry.current = onGuardEntry() ? window.location.href : undefined;
      if (afterPop.current) {
        if (onEntry.current) return;
        const go = afterPop.current;
        afterPop.current = undefined;
        // after the router has handled this pop
        setTimeout(go, 0);
        return;
      }
      // the first back gesture left the extra entry: still the same page, ask here
      if (was === window.location.href && !onEntry.current && activeRef.current && !leaving.current) setGesture(true);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // arm: a close watcher, or the extra entry (kept when the page is already on one)
  useEffect(() => {
    if (!active || asking || leaving.current) return;
    if (onGuardEntry()) {
      onEntry.current = window.location.href;
      return;
    }
    const Ctor = closeWatcherCtor();
    if (Ctor && pageHasBeenActive()) {
      let watcher: CloseWatcherLike | undefined;
      try {
        watcher = new Ctor();
      } catch {
        watcher = undefined;
      }
      if (watcher) {
        const w = watcher;
        // a watcher closes once; `stay()` arms a new one
        w.onclose = () => {
          if (!leaving.current) setGesture(true);
        };
        return () => w.destroy();
      }
    }
    window.history.pushState({ ...(historyState() ?? {}), [MARK]: true }, '');
    onEntry.current = window.location.href;
  }, [active, asking]);

  // nothing to lose anymore: remove the extra entry, so no back leads nowhere
  useEffect(() => {
    if (active || leaving.current || afterPop.current || !onGuardEntry()) return;
    afterPop.current = () => {};
    window.history.back();
  }, [active]);

  const pass = useCallback((go: () => void) => {
    leaving.current = true;
    setGesture(false);
    if (afterPop.current) {
      // a back from the extra entry is already on its way (the guard just became inactive): go after it
      afterPop.current = go;
    } else if (onGuardEntry()) {
      afterPop.current = go;
      window.history.back();
    } else go();
  }, []);

  const leave = useCallback(
    (before?: () => Promise<unknown> | void) => {
      leaving.current = true;
      void Promise.resolve(before?.())
        .catch(() => undefined)
        .then(() => {
          const b = blockerRef.current;
          if (b.state === 'blocked') {
            setGesture(false);
            b.proceed();
            return;
          }
          pass(() => {
            const idx = historyState()?.idx;
            if (typeof idx === 'number' && idx > 0) navigate(-1);
            else navigate(fallbackPath, { replace: true });
          });
        });
    },
    [fallbackPath, navigate, pass],
  );

  const stay = useCallback(() => {
    if (leaving.current) return;
    const b = blockerRef.current;
    if (b.state === 'blocked') b.reset();
    setGesture(false);
  }, []);

  return { asking, leave, stay, pass };
}
