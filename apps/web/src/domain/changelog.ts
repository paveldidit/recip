/**
 * Which "Neu in reciP" entries this phone has not shown yet (decision 268). Pure logic, no storage.
 * Entries are ordered newest first; the phone remembers the id of the newest entry it showed.
 */
export interface UnseenResult<E> {
  /** Entries to show in the sheet, newest first (empty: show nothing). */
  entries: E[];
  /** Id to remember as seen; undefined when nothing needs to be stored. */
  remember?: string;
}

export function unseenEntries<E extends { id: string }>(entries: readonly E[], seenId: string | undefined): UnseenResult<E> {
  const latest = entries[0]?.id;
  if (!latest) return { entries: [] };
  // first start after an install, or a phone that never stored anything: only remember the current state
  if (seenId === undefined) return { entries: [], remember: latest };
  if (seenId === latest) return { entries: [] };
  const at = entries.findIndex((e) => e.id === seenId);
  // an id this version does not know (a newer app ran before, or an entry was removed): nothing to show
  if (at < 0) return { entries: [], remember: latest };
  return { entries: entries.slice(0, at), remember: latest };
}

/** The sheet shows at most this many entries; more are reachable through "Alle Änderungen". */
export const SHEET_MAX_ENTRIES = 3;

/** "22.12.2026" for an ISO date "2026-12-22"; the input unchanged when it is not such a date. */
export function formatChangelogDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}
