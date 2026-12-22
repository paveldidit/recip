import { hexToOklch, isBrightMain, oklchToHex, type Oklch, type PaletteColors, type PaletteLightMode, type PaletteSideColor } from '@recip/shared';

/** A colour in the editor. Hue and strength are kept next to the code: grey, black and white would lose them. */
export interface PickedColor extends Oklch {
  hex: string;
}

export interface PaletteForm {
  name: string;
  main: PickedColor;
  /** Missing = suggestion. */
  second?: PickedColor;
  base?: PickedColor;
  nav?: PickedColor;
  lightMode: PaletteLightMode;
}

export type PaletteFieldId = 'main' | PaletteSideColor;
export const paletteFields: readonly PaletteFieldId[] = ['main', 'second', 'base', 'nav'];

/** Below this strength a colour has no visible hue. */
const GRAY = 0.004;

/** A colour from a field or a typed code; a grey one takes over the hue chosen before. */
export function pickColor(hex: string, previous?: PickedColor): PickedColor {
  const { l, c, h } = hexToOklch(hex);
  return { hex, l, c, h: c < GRAY && previous ? previous.h : h };
}

/** One slider moved; the other two values stay as they were set. */
export function slideColor(color: PickedColor, change: Partial<Oklch>): PickedColor {
  const next = { ...color, ...change };
  return { ...next, hex: oklchToHex(next.l, next.c, next.h) };
}

export function paletteToForm(p: PaletteColors & { name: string }): PaletteForm {
  const form: PaletteForm = { name: p.name, main: pickColor(p.main), lightMode: p.lightMode ?? 'darken' };
  for (const k of ['second', 'base', 'nav'] as const) if (p[k]) form[k] = pickColor(p[k]);
  return form;
}

/** Only what the person chose; the choice for bright colours only while the main colour is bright. */
export function formToPalette(form: PaletteForm): PaletteColors & { name: string } {
  const out: PaletteColors & { name: string } = { name: form.name.trim(), main: form.main.hex };
  for (const k of ['second', 'base', 'nav'] as const) if (form[k]) out[k] = form[k].hex;
  if (isBrightMain(out.main)) out.lightMode = form.lightMode;
  return out;
}
