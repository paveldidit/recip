import { liveQuery } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import type { DependencyList } from 'react';

/**
 * Re-runs `query` whenever the data it read changes (IndexedDB live query).
 * Returns `undefined` while loading.
 */
export function useLive<T>(query: () => Promise<T> | T, deps: DependencyList = []): T | undefined {
  return useLiveQuery(query, deps as unknown[]);
}

/** The same outside of components: calls `onResult` now and after every change. Returns a function that stops it. */
export function watchLive<T>(query: () => Promise<T> | T, onResult: (value: T) => void): () => void {
  const sub = liveQuery(query).subscribe({ next: onResult, error: () => undefined });
  return () => sub.unsubscribe();
}
