import { cuisines as defaultCuisines, uuid, type CuisineOption, type Profile, type SharedSetting } from '@recip/shared';
import { getLocal, setLocal, type LocalSettings } from '../data/kv';
import { db } from '../data/db';
import { repos } from '../repositories';
import { useLive } from './live';

/** Live local (device-only) setting. */
export function useLocalSetting<K extends keyof LocalSettings>(key: K): LocalSettings[K] | undefined {
  return useLive(async () => {
    await db.kv.get(key); // subscribe to changes
    return getLocal(key);
  }, [key]);
}
export { getLocal, setLocal };

// ---------- profiles (shared) ----------
export async function getProfiles(): Promise<Profile[]> {
  const recs = await repos.settingsShared.where('type', 'profile');
  return recs
    .map((r) => ({ id: r.id.replace(/^profile:/, ''), name: (r.value as { name: string }).name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function useProfiles(): Profile[] | undefined {
  return useLive(() => getProfiles(), []);
}

/**
 * Writes a shared setting and keeps fields of the stored `value` this version does not know
 * (the repository merges only the top level; decision 205). A deleted record starts fresh.
 * `remove` names fields to take out of the stored `value` (merging alone can only add or replace).
 */
export async function putSettingValue(id: string, type: string, changes: Record<string, unknown>, remove: readonly string[] = []): Promise<void> {
  const prev = await repos.settingsShared.get(id);
  const prevValue = prev?.value && typeof prev.value === 'object' ? (prev.value as Record<string, unknown>) : {};
  const value: Record<string, unknown> = { ...prevValue, ...changes };
  for (const key of remove) delete value[key];
  await repos.settingsShared.put({ id, type, value } as SharedSetting);
}

export async function saveProfile(name: string, id: string = uuid()): Promise<Profile> {
  await putSettingValue(`profile:${id}`, 'profile', { name: name.trim() });
  return { id, name: name.trim() };
}

/** Removes a surplus profile (e.g. a duplicate created by an older version). Ratings stay stored. */
export async function deleteProfile(id: string): Promise<void> {
  await repos.settingsShared.remove(`profile:${id}`);
}

/** True when two names are the same apart from case and surrounding spaces. */
export function sameProfileName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('de') === b.trim().toLocaleLowerCase('de');
}

/**
 * Splits the profile list into the two people (first profile per distinct
 * name, preferring this device's profile) and surplus ones (duplicates, extras).
 */
export function splitProfiles(profiles: Profile[], currentId?: string): { main: Profile[]; extra: Profile[] } {
  const main: Profile[] = [];
  const ordered = [...profiles.filter((p) => p.id === currentId), ...profiles.filter((p) => p.id !== currentId)];
  for (const p of ordered) {
    if (main.length < 2 && !main.some((m) => sameProfileName(m.name, p.name))) main.push(p);
  }
  return { main: profiles.filter((p) => main.includes(p)), extra: profiles.filter((p) => !main.includes(p)) };
}

export function useCurrentProfile(): Profile | undefined {
  return useLive(async () => {
    await db.kv.get('profileId');
    const id = await getLocal('profileId');
    const profiles = await getProfiles();
    return profiles.find((p) => p.id === id);
  }, []);
}

// ---------- cuisines (config + shared overrides) ----------
export interface CuisineSetting {
  id: string;
  label: string;
  hidden?: boolean;
  custom?: boolean;
  placeholder: number;
  icon: string;
}

export async function getCuisines(includeHidden = false): Promise<CuisineSetting[]> {
  const overrides = await repos.settingsShared.where('type', 'cuisine');
  const map = new Map<string, CuisineSetting>(
    defaultCuisines.map((c) => [c.id, { id: c.id, label: c.label, placeholder: c.placeholder, icon: c.icon }]),
  );
  for (const o of overrides) {
    const id = o.id.replace(/^cuisine:/, '');
    const v = o.value as Partial<CuisineSetting>;
    const prev = map.get(id);
    map.set(id, {
      id,
      label: v.label ?? prev?.label ?? id,
      placeholder: prev?.placeholder ?? (id.length % 3),
      icon: prev?.icon ?? 'ChefHat',
      ...(v.hidden ? { hidden: true } : {}),
      ...(prev ? {} : { custom: true }),
    });
  }
  return [...map.values()].filter((c) => includeHidden || !c.hidden);
}

export function useCuisines(includeHidden = false): CuisineSetting[] | undefined {
  return useLive(() => getCuisines(includeHidden), [includeHidden]);
}

export async function saveCuisine(c: { id: string; label: string; hidden?: boolean }): Promise<void> {
  await putSettingValue(`cuisine:${c.id}`, 'cuisine', { label: c.label, hidden: !!c.hidden });
}

export function cuisineOptions(list: CuisineSetting[]): CuisineOption[] {
  return list.map((c) => ({ id: c.id, label: c.label }));
}
