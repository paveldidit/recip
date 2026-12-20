import { Check } from 'lucide-react';
import { cx } from './cx';

/** Large round checkbox (shopping list, cooking mode). */
export function CheckCircle({ checked, size = 28 }: { checked: boolean; size?: number }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full border-2 transition',
        checked ? 'border-accent bg-accent text-on-accent' : 'border-border bg-bg',
      )}
      style={{ width: size, height: size }}
    >
      {checked && <Check size={size * 0.6} strokeWidth={3} />}
    </span>
  );
}

/**
 * Small square checkbox with rounded corners (shopping list, decision 234). 1.25rem (20 px at
 * normal text size), so it grows with the phone's text size like the text next to it.
 */
export function CheckSquare({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex size-5 shrink-0 items-center justify-center rounded-[0.3rem] border-2 transition-colors',
        checked ? 'border-accent bg-accent text-on-accent' : 'border-muted bg-bg',
      )}
    >
      {checked && <Check className="size-[0.95rem]" strokeWidth={3.5} />}
    </span>
  );
}
