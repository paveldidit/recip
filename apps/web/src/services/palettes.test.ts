import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { derivePalette, MAX_PALETTES, type SharedSetting } from '@recip/shared';
import { db, resetDb } from '../data/db';
import { initDevice } from '../data/device';
import { repos } from '../repositories';
import { choosePalette, deletePalette, getPalette, getPalettes, PaletteLimitError, restorePalette, savePalette, startColor, watchChosenPalette } from './palettes';
import { getCuisines, getProfiles, saveCuisine, saveProfile } from './settings';
import { applyTheme, getCachedPalette, getColorSchemeId, setColorScheme } from './theme';

const COPY = 'recip.customPalette';
const shownBg = () => /--recip-bg:(#[0-9A-F]{6})/.exec(document.getElementById('custom-palette')?.textContent ?? '')?.[1];
const theme = () => document.documentElement.getAttribute('data-color-theme');
const value = async (id: string) => (await repos.settingsShared.getRaw(`palette:${id}`))?.value;
let stop: () => void = () => {};

/** A record as the sync writes it: straight into the table, without the repository. */
async function fromSync(rec: Partial<SharedSetting> & { id: string }) {
  await db.collection<SharedSetting>('settingsShared').put({ type: 'palette', value: {}, updatedAt: '9', updatedBy: 'other', ...rec });
}

beforeEach(async () => {
  resetDb();
  await initDevice();
  localStorage.clear();
  document.getElementById('custom-palette')?.remove();
  applyTheme();
});
afterEach(() => stop());

describe('stored palettes', () => {
  it('stores only the chosen colours and lists them in order', async () => {
    const a = await savePalette({ name: ' Meer ', main: '#0E7C86' });
    const b = await savePalette({ name: 'Sonne', main: '#FFE500', second: '#112233', lightMode: 'surface' });
    expect(await value(a.id)).toEqual({ name: 'Meer', main: '#0E7C86', order: 1 });
    expect(await value(b.id)).toEqual({ name: 'Sonne', main: '#FFE500', second: '#112233', lightMode: 'surface', order: 2 });
    expect((await getPalettes()).map((p) => p.name)).toEqual(['Meer', 'Sonne']);
  });

  it('a change keeps unknown fields and the place; a colour back to "suggestion" loses its field', async () => {
    const { id } = await savePalette({ name: 'A', main: '#FFE500', second: '#112233', base: '#445566', lightMode: 'surface' });
    await repos.settingsShared.put({ id: `palette:${id}`, type: 'palette', value: { ...((await value(id)) as object), future: { x: 1 } } });
    await savePalette({ name: 'B', main: '#0E7C86', base: '#445566' }, id);
    // the choice for bright colours goes together with the bright colour
    expect(await value(id)).toEqual({ name: 'B', main: '#0E7C86', base: '#445566', order: 1, future: { x: 1 } });
  });

  it('stops at 12, but shows more when two phones added some at the same time', async () => {
    for (let i = 0; i < MAX_PALETTES; i++) await savePalette({ name: `P${i}`, main: '#0E7C86' });
    await expect(savePalette({ name: 'zu viel', main: '#0E7C86' })).rejects.toBeInstanceOf(PaletteLimitError);
    await fromSync({ id: 'palette:other', value: { name: 'Vom anderen', main: '#112233', order: 12 } });
    const all = await getPalettes();
    expect(all).toHaveLength(13);
    // changing still works
    await savePalette({ name: 'neu', main: '#0E7C86' }, all[0]!.id);
    expect((await getPalette(all[0]!.id))?.name).toBe('neu');
  });

  it('skips records without a valid main colour and does not mix with profiles and cuisines', async () => {
    await saveProfile('Anna', 'p1');
    await saveCuisine({ id: 'c1', label: 'Eigene Küche' });
    await fromSync({ id: 'palette:bad', value: { name: 'x', main: 'red;}' } });
    await fromSync({ id: 'palette:noname', value: { main: '#112233', nav: '</style>' } });
    expect(await getPalettes()).toEqual([{ id: 'noname', name: 'Eigene Palette', main: '#112233', order: 0 }]);
    expect(await getProfiles()).toEqual([{ id: 'p1', name: 'Anna' }]);
    expect((await getCuisines()).filter((c) => c.custom).map((c) => c.id)).toEqual(['c1']);
  });
});

describe('the palette in use', () => {
  it('is applied at once and kept ready for the next start; a fixed scheme takes it out again', async () => {
    const p = await savePalette({ name: 'Meer', main: '#0E7C86' });
    choosePalette(p);
    expect(getColorSchemeId()).toBe(`custom:${p.id}`);
    expect(theme()).toBe('custom');
    expect(shownBg()).toBe(derivePalette(p).light.bg);
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe(derivePalette(p).light.bg);
    expect(getCachedPalette()).toMatchObject({ id: p.id, name: 'Meer' });

    setColorScheme('dove');
    expect(theme()).toBe('dove');
    expect(document.getElementById('custom-palette')).toBeNull();
    expect(localStorage.getItem(COPY)).toBeNull();
  });

  it('follows a change from the other phone and writes the copy only then', async () => {
    const p = await savePalette({ name: 'Meer', main: '#0E7C86' });
    choosePalette(p);
    const set = vi.spyOn(Storage.prototype, 'setItem');
    stop = watchChosenPalette();
    await new Promise((r) => setTimeout(r, 50));
    expect(set).not.toHaveBeenCalled();
    set.mockRestore();
    await fromSync({ id: `palette:${p.id}`, value: { name: 'Beere', main: '#8F2F36', order: 1 } });
    await vi.waitFor(() => expect(getCachedPalette()?.name).toBe('Beere'));
    expect(shownBg()).toBe(derivePalette({ main: '#8F2F36' }).light.bg);
  });

  it('does not use a palette that only arrives', async () => {
    stop = watchChosenPalette();
    await fromSync({ id: 'palette:new', value: { name: 'Neu', main: '#8F2F36', order: 1 } });
    await new Promise((r) => setTimeout(r, 50));
    expect(theme()).toBe('forest');
  });

  it('without a usable copy the default scheme shows until the database is read', async () => {
    const p = await savePalette({ name: 'Meer', main: '#0E7C86' });
    localStorage.setItem('recip.colorScheme', `custom:${p.id}`);
    localStorage.setItem(COPY, '{broken');
    applyTheme();
    expect(theme()).toBe('forest');
    expect(getColorSchemeId()).toBe('forest');
    stop = watchChosenPalette();
    await vi.waitFor(() => expect(theme()).toBe('custom'));
    expect(getCachedPalette()?.id).toBe(p.id);
  });

  it('deleted while in use, on this phone or the other: the colours stay, also when the record is gone; undo brings it back', async () => {
    const p = await savePalette({ name: 'Meer', main: '#FFE500' });
    choosePalette(p);
    const copy = localStorage.getItem(COPY);
    stop = watchChosenPalette();
    await deletePalette(p.id);
    await new Promise((r) => setTimeout(r, 50));
    expect(await getPalettes()).toEqual([]);
    expect([theme(), localStorage.getItem(COPY)]).toEqual(['custom', copy]);
    expect(await startColor()).toBe('#FFE500');

    await restorePalette(p.id);
    expect((await getPalettes()).map((x) => x.id)).toEqual([p.id]);

    await db.collection('settingsShared').delete(`palette:${p.id}`);
    await new Promise((r) => setTimeout(r, 50));
    expect([theme(), localStorage.getItem(COPY)]).toEqual(['custom', copy]);
    expect(await startColor()).toBe('#7A6D00');
  });
});

it('a new palette starts with the main colour of the scheme in use', async () => {
  setColorScheme('fjord');
  expect(await startColor()).toMatch(/^#[0-9A-F]{6}$/);
  choosePalette(await savePalette({ name: 'Gelb', main: '#FFE500' }));
  expect(await startColor()).toBe('#FFE500');
});
