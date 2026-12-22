import { useEffect, useState } from 'react';
import { t } from '../i18n';
import type { ChangelogEntry } from '../i18n/de/changelog';
import { unseenEntries } from '../domain/changelog';
import { getLocal, setLocal } from '../data/kv';

export type { ChangelogEntry };

/**
 * "Neu in reciP" after an update (decision 268). Reads which entry this phone showed last (kv, never synced).
 * Without a stored value (new install) it only stores the newest entry. Returns the entries to show once,
 * undefined while loading.
 */
export function useUnseenChangelog(): ChangelogEntry[] | undefined {
  const [entries, setEntries] = useState<ChangelogEntry[] | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const seen = await getLocal('changelogSeen');
      const result = unseenEntries(t.changelog.entries, seen);
      if (result.entries.length === 0 && result.remember) await setLocal('changelogSeen', result.remember);
      if (!cancelled) setEntries(result.entries);
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return entries;
}

/** Closing the sheet marks everything up to the newest entry as seen. */
export async function markChangelogSeen(): Promise<void> {
  const latest = t.changelog.entries[0]?.id;
  if (latest) await setLocal('changelogSeen', latest);
}
