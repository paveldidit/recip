import { useEffect, useState } from 'react';

/** Input types that open the on-screen keyboard. */
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', 'date', 'time', 'datetime-local', 'month', 'week', '']);

export function isEditable(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) return TEXT_INPUTS.has(el.type) && !el.readOnly && !el.disabled;
  return el instanceof HTMLElement && el.isContentEditable;
}

/**
 * The keyboard counts as open when a text field has focus and the visible height shrank clearly below the
 * full height of the window. Android shrinks the window (`innerHeight`), iOS only the visual viewport – both
 * are checked. Without a shrink (hardware keyboard, desktop) the keyboard counts as closed.
 */
export function keyboardOpen(s: { focusedEditable: boolean; fullHeight: number; innerHeight: number; visualHeight?: number }): boolean {
  if (!s.focusedEditable || s.fullHeight <= 0) return false;
  const visible = Math.min(s.innerHeight, s.visualHeight ?? s.innerHeight);
  return visible < s.fullHeight * 0.8;
}

/** True while the on-screen keyboard is open (see {@link keyboardOpen}). */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    let full = window.innerHeight;
    let width = window.innerWidth;
    const update = () => {
      // full height = the largest window height seen at the current width (a rotation starts over)
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        full = window.innerHeight;
      }
      full = Math.max(full, window.innerHeight);
      const focusedEditable = isEditable(document.activeElement);
      setOpen(keyboardOpen({ focusedEditable, fullHeight: full, innerHeight: window.innerHeight, ...(vv ? { visualHeight: vv.height } : {}) }));
    };
    // focus changes come before the keyboard animation; check again once it settled
    const later = () => {
      update();
      window.setTimeout(update, 350);
    };
    window.addEventListener('resize', update);
    vv?.addEventListener('resize', update);
    document.addEventListener('focusin', later);
    document.addEventListener('focusout', later);
    return () => {
      window.removeEventListener('resize', update);
      vv?.removeEventListener('resize', update);
      document.removeEventListener('focusin', later);
      document.removeEventListener('focusout', later);
    };
  }, []);
  return open;
}
