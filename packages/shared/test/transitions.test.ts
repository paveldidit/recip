import { describe, expect, it } from 'vitest';
import { isStepTransition } from '../src';

describe('isStepTransition (decision 213)', () => {
  it('matches the whole line, case and punctuation do not matter', () => {
    for (const t of ['Alles parat?', 'alles parat', 'ALLES PARAT ?!', "Los geht's!", 'Los geht’s', 'los gehts']) expect(isStepTransition(t)).toBe(true);
  });
  it('does not match a step that goes on, or other lines', () => {
    for (const t of ['Alles parat? Dann den Ofen vorheizen.', 'Los geht es mit dem Teig.', 'Parat', '', '?']) expect(isStepTransition(t)).toBe(false);
  });
});
