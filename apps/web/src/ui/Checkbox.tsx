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
