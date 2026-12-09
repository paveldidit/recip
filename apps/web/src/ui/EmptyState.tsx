import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-card bg-accent-soft text-accent-strong">
        <Icon size={30} strokeWidth={1.8} aria-hidden />
      </div>
      <h2 className="section-title">{title}</h2>
      {text && <p className="mt-2 max-w-xs text-[0.95rem] text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
