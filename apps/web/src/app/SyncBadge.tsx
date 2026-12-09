import { useState } from 'react';
import { Cloud, CloudOff, RefreshCw, TriangleAlert, Smartphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { plural, t } from '../i18n';
import { requestSync, useSyncState } from '../services/sync';
import { Button, Sheet, cx } from '../ui';

/**
 * Small sync status pill. Tap = sync now; on an error it shows the cause with
 * "Erneut versuchen" and a way to the settings (U24: phones have no tooltips).
 * "Nur auf diesem Gerät" leads to the sync settings.
 */
export function SyncBadge({ className }: { className?: string }) {
  const s = useSyncState();
  const navigate = useNavigate();
  const [details, setDetails] = useState(false);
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
  const onTap = () => {
    if (s.status === 'error') setDetails(true);
    else if (s.status === 'disabled') navigate('/settings/sync');
    else void requestSync('manual');
  };
  return (
    <>
      <button
        type="button"
        onClick={onTap}
        className={cx('inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold', tone, className)}
        aria-haspopup={s.status === 'error' ? 'dialog' : undefined}
      >
        <Icon size={14} className={s.status === 'syncing' ? 'animate-spin' : undefined} aria-hidden />
        {text}
      </button>
      {s.status === 'error' && (
        <Sheet
          open={details}
          onClose={() => setDetails(false)}
          title={t.sync.errorTitle}
          footer={
            <div className="flex flex-col gap-2 pb-1">
              <Button
                block
                onClick={() => {
                  setDetails(false);
                  void requestSync('manual');
                }}
              >
                {t.common.retry}
              </Button>
              <Button
                block
                variant="secondary"
                onClick={() => {
                  setDetails(false);
                  navigate('/settings/sync');
                }}
              >
                {t.sync.toSettings}
              </Button>
            </div>
          }
        >
          <p className="pt-1 pb-3">{s.message ?? t.sync.errors.unknown}</p>
        </Sheet>
      )}
    </>
  );
}
