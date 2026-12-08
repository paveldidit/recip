import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from './cx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'highlight';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'lg' | 'sm';
  icon?: LucideIcon;
  block?: boolean;
  children?: ReactNode;
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent active:brightness-95',
  secondary: 'bg-surface text-text active:brightness-95',
  ghost: 'bg-transparent text-text active:bg-surface',
  danger: 'bg-danger-soft text-danger active:brightness-95',
  highlight: 'bg-highlight text-on-highlight active:brightness-95',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon: Icon, block, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-control font-semibold transition disabled:opacity-50 disabled:pointer-events-none select-none',
        size === 'lg' && 'min-h-14 px-6 text-base',
        size === 'md' && 'min-h-11 px-4 text-[0.95rem]',
        size === 'sm' && 'min-h-9 px-3 text-sm',
        block && 'w-full',
        variants[variant],
        className,
      )}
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
