import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

/** Duration of the slide when the ticked rows move down (decision 233). */
const FLIP_MS = 220;

export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * FLIP animation for elements with `data-flip-key` inside `container`: call the returned
 * `capture()` right before a state change that moves them; after the next render each
 * element slides from its old to its new place. Does nothing with reduced motion.
 */
export function useFlip(container: RefObject<HTMLElement | null>): () => void {
  const before = useRef<Map<string, number> | null>(null);

  useLayoutEffect(() => {
    const old = before.current;
    const root = container.current;
    if (!old || !root) return;
    before.current = null;
    for (const el of root.querySelectorAll<HTMLElement>('[data-flip-key]')) {
      const top = old.get(el.dataset.flipKey ?? '');
      if (top === undefined || typeof el.animate !== 'function') continue;
      const dy = top - el.getBoundingClientRect().top;
      if (Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: FLIP_MS, easing: 'ease-out' });
    }
  });

  return useCallback(() => {
    const root = container.current;
    if (!root || prefersReducedMotion()) return;
    before.current = new Map([...root.querySelectorAll<HTMLElement>('[data-flip-key]')].map((el) => [el.dataset.flipKey ?? '', el.getBoundingClientRect().top] as const));
  }, [container]);
}
