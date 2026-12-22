import { Star } from 'lucide-react';
import { cx } from './cx';
import { fmt, plural, t } from '../i18n';

export function Stars({ value, onChange, size = 28, label = t.common.rating }: { value: number; onChange?: (v: number) => void; size?: number; label?: string }) {
  return (
    <div className="inline-flex items-center gap-0.5" role={onChange ? 'radiogroup' : 'img'} aria-label={fmt(t.common.ratingOf, { label, n: value })}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= Math.round(value);
        const star = <Star size={size} strokeWidth={1.8} className={cx(filled ? 'fill-accent text-accent' : 'text-border')} aria-hidden />;
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            aria-label={plural(t.common.stars, n)}
            // 44 px like at normal text size, so five stars stay in one row with large text (decision 247)
            className="flex h-[min(2.75rem,44px)] w-[min(2.75rem,44px)] items-center justify-center"
            onClick={() => onChange(n === value ? 0 : n)}
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}
