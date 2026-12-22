import { forwardRef, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from './cx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'highlight';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'lg' | 'sm';
  icon?: LucideIcon;
  block?: boolean;
  /** Ignores the second tap of a double tap: the action must not run twice (U6). */
  once?: boolean;
  children?: ReactNode;
}

/** Taps within this time after the previous one are ignored on `once` buttons (a double tap, not a deliberate retry). */
const ONCE_MS = 600;

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent active:brightness-95',
  secondary: 'bg-surface text-text active:brightness-95',
  ghost: 'bg-transparent text-text active:bg-surface',
  danger: 'bg-danger-soft text-danger active:brightness-95',
  highlight: 'bg-highlight text-on-highlight active:brightness-95',
};

/**
 * Disabled = fixed, muted, opaque colours instead of transparency (decision 195): a see-through
 * button in a bar lets the list show through and texts overlap. Filled variants turn into a
 * surface button with a border; textMuted on surface is ≥ 4.5:1 in every scheme (brand.test.ts).
 */
const filledDisabled = 'disabled:bg-surface disabled:text-muted disabled:ring-1 disabled:ring-inset disabled:ring-border';
const disabledVariants: Record<Variant | 'overlay', string> = {
  primary: filledDisabled,
  danger: filledDisabled,
  highlight: filledDisabled,
  secondary: 'disabled:text-muted',
  ghost: 'disabled:text-muted',
  overlay: 'disabled:text-muted',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon: Icon, block, once, className, children, type = 'button', onClick, ...rest },
  ref,
) {
  const last = useRef(0);
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-control font-semibold transition disabled:pointer-events-none select-none',
        // less padding on narrow screens, for large text (U21); the padding does not grow beyond its pixel size at
        // normal text size (decision 247)
        size === 'lg' && 'min-h-14 px-[min(1rem,16px)] text-base min-[400px]:px-[min(1.5rem,24px)]',
        size === 'md' && 'min-h-11 px-4 text-[0.95rem]',
        size === 'sm' && 'min-h-11 px-3 text-sm', // 44 px touch target also for small buttons (U44)
        block && 'w-full',
        variants[variant],
        disabledVariants[variant],
        className,
      )}
      onClick={(e) => {
        if (once) {
          const now = Date.now();
          if (e.detail > 1 || now - last.current < ONCE_MS) {
            e.preventDefault(); // also stops a second form submit
            return;
          }
          last.current = now;
        }
        onClick?.(e);
      }}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 16 : 20} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  variant?: Variant | 'overlay';
  size?: number;
  active?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, label, variant = 'ghost', size = 44, active, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-control transition disabled:pointer-events-none',
        variant === 'overlay'
          ? 'bg-bg/90 text-text shadow-sm backdrop-blur'
          : variants[variant as Variant],
        disabledVariants[variant],
        active && 'text-accent',
        className,
      )}
      style={{ width: size, height: size }}
      {...rest}
    >
      <Icon size={Math.round(size * 0.48)} strokeWidth={2} aria-hidden />
    </button>
  );
});
