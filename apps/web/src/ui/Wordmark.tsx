import { brand } from '@recip/shared/brand';
import { cx } from './cx';

/** The "reciP" wordmark – exact spelling, P in accent colour. Never text-transform. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx('font-extrabold tracking-tight normal-case', className)} aria-label={brand.name}>
      <span aria-hidden>{brand.wordmark.base}</span>
      <span aria-hidden className="text-accent">
        {brand.wordmark.highlight}
      </span>
    </span>
  );
}
