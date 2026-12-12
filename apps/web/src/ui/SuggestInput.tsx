import { useId, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { cx } from './cx';
import { IconButton } from './Button';

export interface Suggestion {
  id: string;
  label: string;
  /** Small secondary text (e.g. the synonym that matched). */
  hint?: string;
}

/**
 * Text input with an inline suggestion list (autocomplete) and a submit button.
 * Suggestions are rendered in the flow below the field – robust on mobile keyboards.
 * Enter / the plus button submits the raw text; tapping a suggestion picks it.
 */
export function SuggestInput({
  value,
  onChange,
  onSubmit,
  onPick,
  suggestions,
  placeholder,
  label,
  submitLabel,
  message,
  emptyText,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (text: string) => void;
  onPick: (s: Suggestion) => void;
  suggestions: Suggestion[];
  placeholder: string;
  label: string;
  submitLabel: string;
  /** Hint/warning shown under the field. */
  message?: ReactNode;
  /** Shown when there is input but no suggestion. */
  emptyText?: string;
  className?: string;
}) {
  const listId = useId();
  const hasText = value.trim().length > 0;
  return (
    <div className={className}>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (hasText) onSubmit(value.trim());
          else e.currentTarget.querySelector('input')?.focus(); // U43: no greyed-out "+" without a reason
        }}
      >
        <input
          type="text"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="sentences"
          aria-label={label}
          aria-controls={suggestions.length ? listId : undefined}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-12 w-full min-w-0 flex-1 rounded-control bg-surface px-4 py-3 text-base text-text outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
        />
        <IconButton icon={Plus} label={submitLabel} variant="primary" size={48} type="submit" />
      </form>
      {message && <p className="meta mt-2 px-1" role="status">{message}</p>}
      {hasText && suggestions.length > 0 && (
        <ul id={listId} className="mt-2 divide-y divide-divider overflow-hidden rounded-card border border-border bg-bg">
          {suggestions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={cx('flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left active:bg-surface')}
                onClick={() => onPick(s)}
              >
                <span className="font-semibold">{s.label}</span>
                {s.hint && <span className="meta truncate">{s.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasText && suggestions.length === 0 && emptyText && !message && <p className="meta mt-2 px-1">{emptyText}</p>}
    </div>
  );
}
