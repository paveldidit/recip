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
        'inline-flex items-center justify-center gap-2 rounded-control font-semibold transition disabled:opacity-50 disabled:pointer-events-none select-none',
        // less padding on narrow screens, for large text (U21)
        size === 'lg' && 'min-h-14 px-4 text-base min-[400px]:px-6',
        size === 'md' && 'min-h-11 px-4 text-[0.95rem]',
        size === 'sm' && 'min-h-11 px-3 text-sm', // 44 px touch target also for small buttons (U44)
        block && 'w-full',
        variants[variant],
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
        'inline-flex shrink-0 items-center justify-center rounded-control transition disabled:opacity-40',
        variant === 'overlay'
          ? 'bg-bg/90 text-text shadow-sm backdrop-blur'
          : variants[variant as Variant],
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

export interface LabeledIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  /** Word shown under the icon; also the accessible name unless `aria-label` is given. */
  label: string;
  variant?: Variant;
  /** Height of the coloured icon area in px. */
  size?: number;
}

/**
 * Icon with a short word underneath (U34), like the bottom navigation (decision 119).
 * The word is in px so the header still fits with large system text.
 */
export const LabeledIconButton = forwardRef<HTMLButtonElement, LabeledIconButtonProps>(function LabeledIconButton(
  { icon: Icon, label, variant = 'secondary', size = 44, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('group inline-flex shrink-0 flex-col items-center gap-1 rounded-control disabled:opacity-40', className)}
      {...rest}
    >
      <span
        className={cx('flex items-center justify-center rounded-control transition', variants[variant])}
        style={{ height: size, minWidth: size, paddingInline: 4 }}
        aria-hidden
      >
        <Icon size={Math.round(Math.min(size, 48) * 0.48)} strokeWidth={2} />
      </span>
      <span className="text-[12px] leading-[14px] font-semibold whitespace-nowrap">{label}</span>
    </button>
  );
});
