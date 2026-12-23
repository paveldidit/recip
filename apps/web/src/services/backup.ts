import { diffRecords, mergeRecords, migrateRecords, stableStringify, type SyncRecord } from '@recip/shared';
import { collections } from '../data/collections';
import { store } from '../adapters/sync/controller';
import { requestSync, useSyncState } from './sync';
import { getLocal, setLocal } from '../data/kv';
import { db } from '../data/db';
import { repos } from '../repositories';
import { useLive } from './live';

/**
 * "Daten sichern": all synced collections (incl. tombstones) as one JSON file.
 * Never contains local secrets (token, worker key) – only synced collections.
 * Import merges with the same LWW logic as the sync (newer data is never overwritten).
 */

export const BACKUP_FORMAT = 'recip-backup';

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: 1;
  exportedAt: string;
  collections: Record<string, { schemaVersion: number; records: SyncRecord[] }>;
}

export class BackupError extends Error {
  constructor(readonly kind: 'invalid' | 'newer-schema') {
    super(kind);
    this.name = 'BackupError';
  }
}

export async function buildBackup(now = new Date()): Promise<BackupFile> {
  const out: BackupFile = { format: BACKUP_FORMAT, version: 1, exportedAt: now.toISOString(), collections: {} };
  for (const c of collections.list()) {
    const records = (await store.readAll(c.id)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    out.collections[c.id] = { schemaVersion: c.schemaVersion, records };
  }
  return out;
}

/** Export as downloadable file (`recip-backup-YYYY-MM-DD.json`). */
export async function exportBackup(): Promise<{ filename: string; blob: Blob }> {
  const b = await buildBackup();
  const blob = new Blob([stableStringify(b)], { type: 'application/json' });
  await setLocal('lastBackupAt', b.exportedAt);
  return { filename: `recip-backup-${b.exportedAt.slice(0, 10)}.json`, blob };
}

/**
 * The file handed to the share sheet: same bytes as the download, but as a text file
 * (`.txt`, `text/plain`). Chrome on Android only shares a fixed list of file types; `.json`
 * is not on it and `share()` rejects it with NotAllowedError (decision 286).
 */
export function shareableFile(blob: Blob, filename: string): File {
  return new File([blob], filename.replace(/\.json$/i, '.txt'), { type: 'text/plain' });
}

/**
 * true when the phone can hand a file to other apps (share sheet with files).
 * Chrome's canShare() does not check the file type, so this cannot replace shareableFile().
 */
export function canShareFiles(): boolean {
  try {
    const probe = shareableFile(new Blob(['{}']), 'recip.json');
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Opens the share sheet with the file (e.g. to save it in "Dateien" or send it). */
export async function shareFile(blob: Blob, filename: string): Promise<'shared' | 'cancelled' | 'failed'> {
  try {
    // no await before share(): it needs the tap that is being handled
    await navigator.share({ files: [shareableFile(blob, filename)] });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

/** Triggers a browser download of a blob. */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('invalid');
  }
  const b = raw as Partial<BackupFile>;
  if (!b || b.format !== BACKUP_FORMAT || !b.collections || typeof b.collections !== 'object') throw new BackupError('invalid');
  return b as BackupFile;
}

/** Merges a backup into the local data; returns the number of records taken over. */
export async function importBackup(text: string): Promise<number> {
  const b = parseBackup(text);
  const plan: { id: string; records: SyncRecord[] }[] = [];
  for (const c of collections.list()) {
    const part = b.collections[c.id];
    if (!part || !Array.isArray(part.records)) continue;
    const version = typeof part.schemaVersion === 'number' ? part.schemaVersion : 1;
    if (version > c.schemaVersion) throw new BackupError('newer-schema');
    const incoming = migrateRecords(
      part.records.filter((r) => r && typeof r.id === 'string' && typeof r.updatedAt === 'string'),
      version,
      c.schemaVersion,
      c.migrations,
    );
    const local = await store.readAll(c.id);
    const { changed } = diffRecords(local, mergeRecords(local, incoming));
    plan.push({ id: c.id, records: changed });
  }
  let n = 0;
  for (const p of plan) {
    await store.importRecords(p.id, p.records);
    n += p.records.length;
  }
  if (n > 0) void requestSync('backup-import');
  return n;
}

/** Days after which a device without sync is reminded to export a backup (U40). */
export const BACKUP_REMINDER_DAYS = 30;

/**
 * Date of the last exported backup (undefined: never) and whether a reminder is due:
 * without sync the recipes live only on this phone, so after BACKUP_REMINDER_DAYS (or when
 * there was none) the app reminds to export one. undefined while loading.
 */
export function useBackupStatus(now = Date.now()): { last?: string; due: boolean } | undefined {
  const sync = useSyncState();
  // one live query, so a missing date is not mistaken for "still loading"
  const data = useLive(async () => {
    await db.kv.get('lastBackupAt'); // subscribe to changes
    const last = await getLocal('lastBackupAt');
    const recipes = (await repos.recipes.all()).filter((r) => !r.inbox).length;
    return { last, recipes };
  }, []);
  if (!data) return undefined;
  const recent = !!data.last && now - Date.parse(data.last) < BACKUP_REMINDER_DAYS * 86_400_000;
  const due = sync.status === 'disabled' && data.recipes > 0 && !recent;
  return data.last ? { last: data.last, due } : { due };
}
