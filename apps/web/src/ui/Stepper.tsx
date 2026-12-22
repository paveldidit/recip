import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { fmt, t } from '../i18n';
import { IconButton } from './Button';

/**
 * − / + with the number in between. A tap on the number turns it into a field to type
 * the value directly (many taps for 2 → 12 were tiring, usability test section 3).
 */
export function Stepper({ value, onChange, min = 1, max = 99, label, format }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; format?: (v: number) => string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = format ? format(value) : String(value);
  const commit = () => {
    const n = Math.round(Number(draft?.replace(',', '.')));
    if (draft !== null && Number.isFinite(n) && n > 0) onChange(Math.max(min, Math.min(max, n)));
    setDraft(null);
  };
  return (
    // gaps and padding keep their pixel size with large text, so that it fits on a 360 px phone (decision 276)
    <div className="inline-flex items-center gap-[min(0.25rem,4px)] rounded-control bg-surface p-[min(0.25rem,4px)]" role="group" aria-label={label}>
      <IconButton icon={Minus} label={fmt(t.common.stepperDecrease, { label })} size={44} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} />
      {draft === null ? (
        <button
          type="button"
          className="min-h-11 min-w-10 rounded-control px-[min(0.25rem,4px)] text-center font-bold tabular-nums"
          aria-label={fmt(t.common.stepperValue, { label, value: shown })}
          aria-live="polite"
          onClick={() => setDraft(String(value))}
        >
          {shown}
        </button>
      ) : (
        <input
          type="text"
          inputMode="numeric"
          enterKeyHint="done"
          aria-label={label}
          autoFocus
          value={draft}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setDraft(null);
          }}
          className="h-11 w-14 rounded-control bg-bg text-center font-bold tabular-nums outline-none focus:ring-2 focus:ring-accent"
        />
      )}
      <IconButton icon={Plus} label={fmt(t.common.stepperIncrease, { label })} size={44} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} />
    </div>
  );
}
