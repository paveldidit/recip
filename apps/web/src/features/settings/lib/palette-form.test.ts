import { describe, expect, it } from 'vitest';
import { formToPalette, paletteToForm, pickColor, slideColor } from './palette-form';

describe('colour in the palette editor', () => {
  it('keeps hue and strength while the lightness slider passes black and white', () => {
    const start = pickColor('#0E7C86');
    const black = slideColor(start, { l: 0 });
    expect(black.hex).toBe('#000000');
    expect(slideColor(slideColor(black, { l: 1 }), { l: start.l }).hex).toBe('#0E7C86');
    expect(slideColor(slideColor(start, { c: 0 }), { c: start.c }).hex).toBe('#0E7C86');
  });

  it('a grey colour code keeps the hue chosen before', () => {
    const teal = pickColor('#0E7C86');
    expect(pickColor('#808080', teal).h).toBe(teal.h);
    expect(pickColor('#D9525A', teal).h).not.toBe(teal.h);
  });
});

describe('palette form', () => {
  it('goes back and forth without inventing colours', () => {
    const p = { name: 'Meer', main: '#0E7C86', nav: '#112233' };
    expect(formToPalette(paletteToForm(p))).toEqual(p);
  });

  it('stores the choice for bright colours only while the main colour is bright', () => {
    const form = { ...paletteToForm({ name: ' Sonne ', main: '#FFE500' }), lightMode: 'surface' as const };
    expect(formToPalette(form)).toEqual({ name: 'Sonne', main: '#FFE500', lightMode: 'surface' });
    expect(formToPalette({ ...form, main: pickColor('#0E7C86') })).toEqual({ name: 'Sonne', main: '#0E7C86' });
  });
});
