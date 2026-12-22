import { useEffect, useState } from 'react';
import { Cloud, CloudCheck, CloudOff, RefreshCw, TriangleAlert, Smartphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fmt, formatAgo, plural, t } from '../i18n';
import { requestSync, useSyncState } from '../services/sync';
import { Button, Sheet, cx } from '../ui';

/**
 * Small sync status pill. Tap = sync now; on an error it shows the cause with
 * "Erneut versuchen" and a way to the settings (U24: phones have no tooltips).
 * "Nur auf diesem Gerät" leads to the sync settings.
 * `ago` (page "Mehr", decision 173): when everything is synced it shows how long ago ("vor 5 Min.")
 * as plain text instead of a pill; the taps stay the same.
 */
export function SyncBadge({ className, ago }: { className?: string; ago?: boolean }) {
  const s = useSyncState();
  const navigate = useNavigate();
  const [details, setDetails] = useState(false);
  const now = useMinuteClock(!!ago);
  let Icon = Cloud;
  let text: string = t.sync.synced;
  let label: string | undefined;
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
      else if (ago && s.lastSyncAt) {
        Icon = CloudCheck;
        text = formatAgo(s.lastSyncAt, now);
        label = fmt(t.sync.syncedAgo, { when: text });
      }
  }
  if (ago) tone = s.status === 'error' ? 'text-danger' : 'text-accent-strong';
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
        className={cx('inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-semibold', ago ? 'px-1' : 'px-3', tone, className)}
        aria-haspopup={s.status === 'error' ? 'dialog' : undefined}
        aria-label={label}
        data-testid="sync-badge"
      >
        <Icon size={14} className={cx('shrink-0', s.status === 'syncing' && 'animate-spin')} aria-hidden />
        <span className="truncate">{text}</span>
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

/** Current time, refreshed every minute while `on` (for "vor 5 Min."). */
function useMinuteClock(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [on]);
  return now;
}
