import { useSyncExternalStore } from 'react';

/** Minimal observable store (used for UI state shared between features). */
export function createStore<T>(initial: T, persistKey?: string) {
  let state = initial;
  if (persistKey) {
    try {
      const raw = sessionStorage.getItem(persistKey);
      if (raw) state = { ...initial, ...JSON.parse(raw) } as T;
    } catch {
      /* ignore */
    }
  }
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: T | ((s: T) => T)) {
      state = typeof next === 'function' ? (next as (s: T) => T)(state) : next;
      if (persistKey) {
        try {
          sessionStorage.setItem(persistKey, JSON.stringify(state));
        } catch {
          /* ignore */
        }
      }
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    use(): T {
      return useSyncExternalStore(this.subscribe, this.get, this.get);
    },
  };
}
