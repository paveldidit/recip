import { beforeAll, describe, expect, it } from 'vitest';
import { initDevice } from '../data/device';
import { deleteProfile, getProfiles, sameProfileName, saveProfile, splitProfiles } from './settings';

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
