import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cx } from './cx';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  removable?: boolean;
  children: ReactNode;
}

/** Filter/selection chip. Active: accent-soft with sage border and check mark. */
export function Chip({ active, removable, className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cx(
        'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-chip border px-3 text-sm font-semibold whitespace-nowrap transition',
        active ? 'border-accent bg-accent-soft text-accent-strong' : 'border-border bg-bg text-text',
        className,
      )}
      {...rest}
    >
      {active && !removable && <Check size={15} strokeWidth={2.5} aria-hidden />}
      {children}
      {removable && <X size={15} strokeWidth={2.5} aria-hidden />}
    </button>
  );
}
