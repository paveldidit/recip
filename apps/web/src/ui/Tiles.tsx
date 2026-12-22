import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from './cx';

/**
 * Small info tile (detail: time, diet, rating). The icon never shrinks; the tile is at least as wide as its label and
 * longest word (no `min-w-0`), so on narrow phones a longer tile takes room from a shorter one; below 400 px the padding
 * is smaller and the value counts too (decision 255). From 401 px nothing changes at normal text size.
 */
export function StatTile({ label, icon: Icon, children, className }: { label: string; icon: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-1 flex-col gap-1 rounded-card bg-surface px-3 py-3 max-[400px]:px-2', className)}>
      <span className="meta flex items-center gap-1.5">
        <Icon size={14} className="shrink-0" aria-hidden />
        {label}
      </span>
      {/* from 401 px the value does not widen the tile, as before (a long word may reach into the padding) */}
      <span className="text-[0.95rem] leading-tight font-bold min-[401px]:w-0 min-[401px]:min-w-full">{children}</span>
    </div>
  );
}
