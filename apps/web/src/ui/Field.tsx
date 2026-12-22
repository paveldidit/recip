import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { Search, X } from 'lucide-react';
import { t } from '../i18n';
import { cx } from './cx';

const fieldCls = 'w-full rounded-control bg-surface px-4 py-3 text-base text-text placeholder:text-muted outline-none focus:ring-2 focus:ring-accent';

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: ReactNode }>(
  function TextField({ label, hint, className, id, ...rest }, ref) {
    const auto = useId();
    const fid = id ?? auto;
    return (
      <label htmlFor={fid} className="block">
        {label && <span className="mb-2 block text-sm leading-snug font-semibold break-words">{label}</span>}
        <input ref={ref} id={fid} className={cx(fieldCls, 'min-h-12', className)} {...rest} />
        {hint && <span className="meta mt-1.5 block leading-snug break-words">{hint}</span>}
      </label>
    );
  },
);

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: ReactNode }>(
  function TextArea({ label, hint, className, id, ...rest }, ref) {
    const auto = useId();
    const fid = id ?? auto;
    return (
      <label htmlFor={fid} className="block">
        {label && <span className="mb-2 block text-sm leading-snug font-semibold break-words">{label}</span>}
        <textarea ref={ref} id={fid} className={cx(fieldCls, 'min-h-28 leading-relaxed', className)} {...rest} />
        {hint && <span className="meta mt-1.5 block leading-snug break-words">{hint}</span>}
      </label>
    );
  },
);

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label?: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div className="relative">
      {/* icon room keeps its pixel size with large text (decision 247) */}
      <Search size={20} className="pointer-events-none absolute top-1/2 left-[min(1rem,16px)] -translate-y-1/2 text-muted" aria-hidden />
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        aria-label={label ?? placeholder}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cx(fieldCls, 'min-h-12 pr-[min(3rem,48px)] pl-[min(3rem,48px)] [&::-webkit-search-cancel-button]:hidden')}
      />
      {value && (
        <button
          type="button"
          aria-label={t.common.close}
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted"
        >
          <X size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-12 items-center gap-3 py-2">
      <span className="min-w-0 flex-1 break-words">
        <span className="block font-semibold">{label}</span>
        {description && <span className="meta block">{description}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className={cx(
          'relative h-7 w-12 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent',
          checked ? 'bg-accent' : 'bg-border',
        )}
      >
        <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-bg shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </label>
  );
}
