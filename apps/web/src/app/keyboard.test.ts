import { describe, expect, it } from 'vitest';
import { keyboardOpen } from './keyboard';

describe('keyboardOpen', () => {
  it('needs a focused text field and a clearly smaller visible height', () => {
    expect(keyboardOpen({ focusedEditable: true, fullHeight: 800, innerHeight: 450 })).toBe(true); // Android: window shrinks
    expect(keyboardOpen({ focusedEditable: true, fullHeight: 800, innerHeight: 800, visualHeight: 420 })).toBe(true); // iOS: visual viewport
    expect(keyboardOpen({ focusedEditable: false, fullHeight: 800, innerHeight: 450 })).toBe(false);
    expect(keyboardOpen({ focusedEditable: true, fullHeight: 800, innerHeight: 790, visualHeight: 790 })).toBe(false); // hardware keyboard
  });
});
