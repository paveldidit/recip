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

export async function saveProfile(name: string, id: string = uuid()): Promise<Profile> {
  await repos.settingsShared.put({ id: `profile:${id}`, type: 'profile', value: { name: name.trim() } } as SharedSetting);
  return { id, name: name.trim() };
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
  await repos.settingsShared.put({ id: `cuisine:${c.id}`, type: 'cuisine', value: { label: c.label, hidden: !!c.hidden } } as SharedSetting);
}

export function cuisineOptions(list: CuisineSetting[]): CuisineOption[] {
  return list.map((c) => ({ id: c.id, label: c.label }));
}
