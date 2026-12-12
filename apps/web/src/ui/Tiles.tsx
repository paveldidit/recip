import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from './cx';

/** Small info tile (detail: time, diet, rating). */
export function StatTile({ label, icon: Icon, children, className }: { label: string; icon: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex min-w-0 flex-1 flex-col gap-1 rounded-card bg-surface px-3 py-3', className)}>
      <span className="meta flex items-center gap-1.5">
        <Icon size={14} aria-hidden />
        {label}
      </span>
      <span className="text-[0.95rem] leading-tight font-bold">{children}</span>
    </div>
  );
}
