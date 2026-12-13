import { beforeAll, describe, expect, it } from 'vitest';
import { initDevice } from '../data/device';
import { repos } from '../repositories';
import { deleteProfile, getCuisines, getProfiles, sameProfileName, saveCuisine, saveProfile, splitProfiles } from './settings';

beforeAll(async () => {
  await initDevice();
});

describe('profiles', () => {
  it('compares names without case and surrounding spaces', () => {
    expect(sameProfileName(' anna ', 'Anna')).toBe(true);
    expect(sameProfileName('Anna', 'Ben')).toBe(false);
  });

  it('keeps one profile per name and lists duplicates as extra, preferring the device profile', () => {
    const profiles = [
      { id: 'a1', name: 'Anna' },
      { id: 'a2', name: 'Anna' },
      { id: 'b1', name: 'Ben' },
      { id: 'b2', name: 'Ben' },
    ];
    expect(splitProfiles(profiles).main.map((p) => p.id)).toEqual(['a1', 'b1']);
    const withCurrent = splitProfiles(profiles, 'b2');
    expect(withCurrent.main.map((p) => p.id)).toEqual(['a1', 'b2']);
    expect(withCurrent.extra.map((p) => p.id)).toEqual(['a2', 'b1']);
  });

  it('deletes a surplus profile', async () => {
    await saveProfile('Carla', 'c1');
    await saveProfile('Carla', 'c2');
    await deleteProfile('c2');
    expect((await getProfiles()).filter((p) => p.name === 'Carla').map((p) => p.id)).toEqual(['c1']);
  });
});

describe('nested setting values keep unknown fields', () => {
  it('saveProfile keeps fields a newer version added to value', async () => {
    await repos.settingsShared.put({ id: 'profile:p-future', type: 'profile', value: { name: 'Dora', color: 'green' } });
    await saveProfile(' Dorothea ', 'p-future');
    expect((await repos.settingsShared.get('profile:p-future'))?.value).toEqual({ name: 'Dorothea', color: 'green' });
    expect((await getProfiles()).find((p) => p.id === 'p-future')?.name).toBe('Dorothea');
  });

  it('saveCuisine keeps fields a newer version added to value', async () => {
    await repos.settingsShared.put({ id: 'cuisine:c-future', type: 'cuisine', value: { label: 'Alt', hidden: false, order: 3 } });
    await saveCuisine({ id: 'c-future', label: 'Neu', hidden: true });
    expect((await repos.settingsShared.get('cuisine:c-future'))?.value).toEqual({ label: 'Neu', hidden: true, order: 3 });
    expect((await getCuisines(true)).find((c) => c.id === 'c-future')).toMatchObject({ label: 'Neu', hidden: true });
  });

  it('a new profile or cuisine starts without a previous value', async () => {
    await saveProfile('Emil', 'p-new');
    await saveCuisine({ id: 'c-new', label: 'Frisch' });
    expect((await repos.settingsShared.get('profile:p-new'))?.value).toEqual({ name: 'Emil' });
    expect((await repos.settingsShared.get('cuisine:c-new'))?.value).toEqual({ label: 'Frisch', hidden: false });
  });

  it('a deleted profile saved again does not take over the old value', async () => {
    await repos.settingsShared.put({ id: 'profile:p-gone', type: 'profile', value: { name: 'Old', color: 'red' } });
    await deleteProfile('p-gone');
    await saveProfile('Neu', 'p-gone');
    expect((await repos.settingsShared.get('profile:p-gone'))?.value).toEqual({ name: 'Neu' });
  });
});
