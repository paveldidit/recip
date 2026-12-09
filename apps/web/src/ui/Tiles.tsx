import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cx } from './cx';

/** Large rounded action tile (home: "Überrasch mich", "Was muss weg?"). */
export function ActionTile({ to, icon: Icon, title, hint, tone }: { to: string; icon: LucideIcon; title: string; hint?: string; tone: 'accent' | 'highlight' }) {
  return (
    <Link
      to={to}
      className={cx(
        'flex min-h-[5.5rem] min-w-0 flex-col justify-between rounded-card p-4 break-words hyphens-auto transition active:brightness-95',
        tone === 'accent' ? 'bg-accent text-on-accent' : 'bg-highlight text-on-highlight',
      )}
    >
      <Icon size={24} strokeWidth={2} aria-hidden />
      <span>
        <span className="block text-base leading-tight font-extrabold">{title}</span>
        {hint && <span className="mt-0.5 block text-xs leading-tight opacity-80">{hint}</span>}
      </span>
    </Link>
  );
}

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
