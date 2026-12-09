import type { Diet } from '@recip/shared';
import type { ReactNode } from 'react';
import { t } from '../i18n';
import { cx } from './cx';

export function Badge({ children, tone = 'accent', className }: { children: ReactNode; tone?: 'accent' | 'neutral' | 'warning' | 'danger'; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex min-h-6 items-center gap-1 rounded-full px-3 py-1 text-xs leading-none font-semibold',
        tone === 'accent' && 'bg-accent-soft text-accent-strong',
        tone === 'neutral' && 'bg-surface text-muted',
        tone === 'warning' && 'bg-warning-soft text-warning',
        tone === 'danger' && 'bg-danger-soft text-danger',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DietBadge({ diet }: { diet: Diet }) {
  return <Badge tone={diet === 'vegan' || diet === 'vegetarian' ? 'accent' : 'neutral'}>{t.diet[diet]}</Badge>;
}
