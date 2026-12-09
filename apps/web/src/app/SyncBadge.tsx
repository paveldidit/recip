import { Cloud, CloudOff, RefreshCw, TriangleAlert, Smartphone } from 'lucide-react';
import { plural, t } from '../i18n';
import { requestSync, useSyncState } from '../services/sync';
import { cx } from '../ui';

/** Small sync status pill (tap = sync now). */
export function SyncBadge({ className }: { className?: string }) {
  const s = useSyncState();
  let Icon = Cloud;
  let text: string = t.sync.synced;
  let tone = 'bg-accent-soft text-accent-strong';
  switch (s.status) {
    case 'disabled':
      Icon = Smartphone;
      text = t.sync.disabled;
      tone = 'bg-surface text-muted';
      break;
    case 'syncing':
      Icon = RefreshCw;
      text = t.sync.syncing;
      break;
    case 'offline':
      Icon = CloudOff;
      text = s.pending ? plural(t.sync.offlinePending, s.pending) : t.sync.errors.offline.split('.')[0]!;
      tone = 'bg-surface text-muted';
      break;
    case 'error':
      Icon = TriangleAlert;
      text = t.sync.error;
      tone = 'bg-danger-soft text-danger';
      break;
    case 'idle':
      if (s.pending) text = plural(t.sync.pending, s.pending);
  }
  return (
    <button
      type="button"
      onClick={() => void requestSync('manual')}
      className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold', tone, className)}
      title={s.status === 'error' ? s.message : text}
    >
      <Icon size={14} className={s.status === 'syncing' ? 'animate-spin' : undefined} aria-hidden />
      {text}
    </button>
  );
}
