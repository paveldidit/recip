import { useEffect, useSyncExternalStore } from 'react';

/**
 * Pages that show their own action bar at the bottom can hide the floating navigation for a while
 * (like the fullscreen routes, but depending on the page state), e.g. the import pages once a picture
 * is picked (decision 184). Counted, so two pages in a transition don't fight over it.
 */
let hiders = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Hides the bottom navigation while `active` is true and the calling page is shown. */
export function useHideBottomNav(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    hiders++;
    emit();
    return () => {
      hiders--;
      emit();
    };
  }, [active]);
}

export function useBottomNavHidden(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hiders > 0,
    () => false,
  );
}
