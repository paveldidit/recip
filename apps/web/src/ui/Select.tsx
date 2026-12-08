import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from './cx';

/** Native select in the look of the other form fields (native picker = best on phones). */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: ReactNode }>(function Select(
  { label, hint, className, id, children, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <label htmlFor={fid} className="block">
      {label && <span className="mb-1.5 block text-sm font-semibold">{label}</span>}
      <span className="relative block">
        <select
          ref={ref}
          id={fid}
          className={cx(
            'min-h-12 w-full appearance-none rounded-control bg-surface py-3 pr-11 pl-4 text-base text-text outline-none focus:ring-2 focus:ring-accent',
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown size={20} aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted" />
      </span>
      {hint && <span className="meta mt-1 block">{hint}</span>}
    </label>
  );
});
