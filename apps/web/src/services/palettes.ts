import {
  buildCachedPalette,
  clipPaletteName,
  derivePalette,
  isBrightMain,
  isHexColor,
  MAX_PALETTES,
  parsePaletteValue,
  uuid,
  type PaletteColors,
  type PaletteScheme,
  type PaletteValue,
} from '@recip/shared';
import { repos } from '../repositories';
import { t } from '../i18n';
import { useLive, watchLive } from './live';
import { putSettingValue } from './settings';
import { chosenPaletteId, colorSchemes, customSchemeId, getCachedPalette, getColorSchemeId, setCustomPalette } from './theme';

/**
 * Custom colour palettes (decisions 271–274): synced as shared settings (`palette:<id>`), chosen per phone.
 * Only the colours a person picked are stored; everything else is derived where it is shown.
 */
const TYPE = 'palette';
const recordId = (id: string) => `${TYPE}:${id}`;

export interface Palette extends PaletteValue {
  id: string;
}

export type PaletteInput = PaletteColors & { name: string };

function toPalette(rec: { id: string; value: unknown }): Palette | undefined {
  const value = parsePaletteValue(rec.value);
  return value && { ...value, id: rec.id.slice(TYPE.length + 1), name: value.name || t.settings.palette.defaultName };
}

/** All readable palettes in the order they were made; more than the limit are shown when two phones added some offline. */
export async function getPalettes(): Promise<Palette[]> {
  const recs = await repos.settingsShared.where('type', TYPE);
  return recs
    .map(toPalette)
    .filter((p) => p !== undefined)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function usePalettes(): Palette[] | undefined {
  return useLive(() => getPalettes(), []);
}

export async function getPalette(id: string): Promise<Palette | undefined> {
  const rec = await repos.settingsShared.get(recordId(id));
  return rec && toPalette(rec);
}

export const palettesFull = (list: readonly Palette[]) => list.length >= MAX_PALETTES;

export class PaletteLimitError extends Error {}

/** Creates a palette (no `id`) or changes one. Colours left out go back to the suggestion: their field is removed. */
export async function savePalette(input: PaletteInput, id?: string): Promise<Palette> {
  const existing = id ? await getPalette(id) : undefined;
  const all = await getPalettes();
  if (!id && palettesFull(all)) throw new PaletteLimitError();
  const paletteId = id ?? uuid();
  const { second, base, nav } = input;
  // the choice for bright colours only means something while the main colour is bright (decision 272)
  const lightMode = isBrightMain(input.main) ? (input.lightMode ?? 'darken') : undefined;
  const optional = { second, base, nav, lightMode };
  const given = Object.fromEntries(Object.entries(optional).filter(([, v]) => v !== undefined));
  const value: PaletteValue = {
    name: clipPaletteName(input.name.trim()),
    main: input.main,
    order: existing?.order ?? Math.max(0, ...all.map((p) => p.order)) + 1,
    ...given,
  };
  await putSettingValue(
    recordId(paletteId),
    TYPE,
    { ...value },
    Object.keys(optional).filter((k) => !(k in given)),
  );
  return { ...value, id: paletteId };
}

/** Deletes a palette on both phones. A phone that uses it keeps its colours until another scheme is chosen (decision 274). */
export async function deletePalette(id: string): Promise<void> {
  await repos.settingsShared.remove(recordId(id));
}

export async function restorePalette(id: string): Promise<void> {
  await repos.settingsShared.restoreMany([recordId(id)]);
}

/** Uses a palette on this phone. */
export function choosePalette(p: Palette): void {
  setCustomPalette(buildCachedPalette(p.id, p));
}

/** Follows the chosen palette: changes from the other phone and a missing copy. Without a record the stored colours stay. */
function followChosen(list: readonly Palette[]): void {
  const id = chosenPaletteId();
  const palette = id ? list.find((p) => p.id === id) : undefined;
  if (!palette) return;
  const next = buildCachedPalette(palette.id, palette);
  if (JSON.stringify(next) !== JSON.stringify(getCachedPalette())) setCustomPalette(next);
}

let stop: (() => void) | undefined;

/** Started once after `initDevice()` (bootstrap). */
export function watchChosenPalette(): () => void {
  stop?.();
  stop = watchLive(() => getPalettes(), followChosen);
  return stop;
}

/** Main colour a new palette starts with: the one of the scheme in use. */
export async function startColor(): Promise<string> {
  const scheme = getColorSchemeId();
  const fixed = colorSchemes.find((c) => c.id === scheme);
  if (fixed) return fixed.light.accent;
  const cached = getCachedPalette();
  const stored = cached && parsePaletteValue((await repos.settingsShared.getRaw(recordId(cached.id)))?.value)?.main;
  // deleted long ago: the derived colour is all that is left
  const derived = /--recip-accent:(#[0-9A-F]{6});/.exec(cached?.css ?? '')?.[1];
  return stored ?? (isHexColor(derived) ? derived : colorSchemes[0].light.accent);
}

export { customSchemeId, derivePalette };
export type { PaletteScheme };
