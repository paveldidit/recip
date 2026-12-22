import { db } from './db';
import { normalizeListView, type ListView } from '../domain/list-views';

/**
 * Local-only device settings (device id, chosen profile, sync config, UI prefs).
 * Never synced. Secrets (token, worker key) live here – never in the code repo.
 */
export interface LocalSettings {
  deviceId: string;
  profileId?: string;
  /** Clock high-water mark (ms). */
  clock: number;
  sync?: {
    provider: 'github';
    owner: string;
    repo: string;
    branch: string;
    token: string;
  };
  worker?: { url: string; key: string };
  onboardingDone: boolean;
  keepAwake: boolean;
  randomPreferLongNotCooked: boolean;
  listView: ListView;
  sortId: string;
  offlineAllImages: boolean;
  /** Show German catalog names for ingredients of non-German recipes (display + shopping list). */
  germanIngredients: boolean;
  /** When this device last exported a backup file (ISO); drives the reminder without sync (U40). */
  lastBackupAt?: string;
  /** Ingredients in the editor as a list of rows or as one text field (decision 229). */
  ingredientEditor: 'list' | 'text';
  /** Shopping list: the "Erledigt (n)" section is open (decision 233). */
  shoppingDoneOpen: boolean;
  /** Shopping list: last open tab, 'all', 'none' or a shop id; only on this phone (decision 244). */
  shoppingTab?: string;
  /** "Neu in reciP": id of the newest changelog entry this phone has shown; only on this phone (decision 268). */
  changelogSeen?: string;
}

export const localDefaults: Omit<LocalSettings, 'deviceId'> = {
  clock: 0,
  onboardingDone: false,
  keepAwake: true,
  randomPreferLongNotCooked: false,
  listView: 'list',
  sortId: 'recent',
  offlineAllImages: false,
  germanIngredients: true,
  ingredientEditor: 'list',
  shoppingDoneOpen: false,
};

export async function getLocal<K extends keyof LocalSettings>(key: K): Promise<LocalSettings[K] | undefined> {
  const e = await db.kv.get(key);
  const value = (e?.value as LocalSettings[K] | undefined) ?? (localDefaults as Partial<LocalSettings>)[key];
  // a stored view this version does not know (older or newer app) shows the list
  return (key === 'listView' ? normalizeListView(value) : value) as LocalSettings[K] | undefined;
}

export async function setLocal<K extends keyof LocalSettings>(key: K, value: LocalSettings[K] | undefined): Promise<void> {
  if (value === undefined) await db.kv.delete(key);
  else await db.kv.put({ key, value });
}
