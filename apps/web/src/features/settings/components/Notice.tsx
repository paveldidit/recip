import type { ReactNode } from 'react';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cx } from '../../../ui';

/** Inline message box (result of a test, warnings, hints). */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'ok' | 'warn' | 'error'; children: ReactNode }) {
  const Icon = tone === 'ok' ? CircleCheck : tone === 'info' ? Info : TriangleAlert;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'flex gap-3 rounded-control px-4 py-3 text-sm',
        tone === 'ok' && 'bg-accent-soft text-accent-strong',
        tone === 'info' && 'bg-surface text-text',
        tone === 'warn' && 'bg-warning-soft text-warning',
        tone === 'error' && 'bg-danger-soft text-danger',
      )}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div className="flex-1">{children}</div>
    </div>
  );
}
