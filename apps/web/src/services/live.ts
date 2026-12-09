import { useLiveQuery } from 'dexie-react-hooks';
import type { DependencyList } from 'react';

/**
 * Re-runs `query` whenever the data it read changes (IndexedDB live query).
 * Returns `undefined` while loading.
 */
export function useLive<T>(query: () => Promise<T> | T, deps: DependencyList = []): T | undefined {
  return useLiveQuery(query, deps as unknown[]);
}
