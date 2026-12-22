import { useState } from 'react';
import { CloudOff, History, RefreshCw } from 'lucide-react';
import { t } from '../../../i18n';
import { Button, ConfirmDialog, Section, Sheet, cx, toast } from '../../../ui';
import { requestSync, useSyncLog, useSyncState } from '../../../services/sync';
import { disableSync, useSyncSettings } from '../../../services/setup';
import { SyncForm, RenewTokenLink } from '../components/SyncForm';
import { Notice } from '../components/Notice';

const T = t.settings.sync;

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return T.never;
  return new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
}

function SyncStatus() {
  const s = useSyncState();
  const pending = s.status === 'disabled' ? 0 : s.pending;
  const rows: [string, string][] = [
    [T.status, T.state[s.status]],
    [T.lastSync, formatDateTime(s.status === 'idle' ? s.lastSyncAt : undefined)],
    [T.pending, String(pending)],
  ];
  return (
    <div className="space-y-3">
      <dl className="divide-y divide-divider rounded-card bg-surface px-4">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-2">
            <dt className="text-muted">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {s.status === 'error' && (
        <Notice tone="error">
          <p>{s.kind === 'unauthorized' ? T.unauthorizedHelp : s.message}</p>
          {s.kind === 'unauthorized' && <RenewTokenLink />}
        </Notice>
      )}
      {s.status === 'offline' && <Notice>{t.sync.errors.offline}</Notice>}
    </div>
  );
}

function SyncLogSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const log = useSyncLog();
  return (
    <Sheet open={open} onClose={onClose} title={T.logTitle}>
      {!log?.length ? (
        <p className="text-muted">{T.logEmpty}</p>
      ) : (
        <ul className="divide-y divide-divider">
          {log.map((e) => (
            <li key={e.id} className="py-2">
              <p className="meta">{formatDateTime(e.at)}</p>
              <p className={cx('text-sm', e.level === 'error' && 'text-danger', e.level === 'warn' && 'text-warning')}>{e.message}</p>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

export default function SyncSection() {
  const settings = useSyncSettings();
  const state = useSyncState();
  const [logOpen, setLogOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Section>
        <p className="text-muted">{T.intro}</p>
      </Section>
      <Section>
        <SyncStatus />
        <div className="mt-3 flex flex-wrap gap-2">
          {settings && (
            <Button icon={RefreshCw} onClick={() => void requestSync('manual')} disabled={state.status === 'syncing'}>
              {T.syncNow}
            </Button>
          )}
          <Button variant="secondary" icon={History} onClick={() => setLogOpen(true)}>
            {T.showLog}
          </Button>
        </div>
      </Section>
      <Section title={t.settings.sections.sync}>
        <SyncForm />
      </Section>
      {settings && (
        <Section>
          <Button variant="danger" icon={CloudOff} onClick={() => setConfirm(true)}>
            {T.disable}
          </Button>
        </Section>
      )}
      <SyncLogSheet open={logOpen} onClose={() => setLogOpen(false)} />
      <ConfirmDialog
        open={confirm}
        title={T.disableConfirmTitle}
        text={T.disableConfirmText}
        confirmLabel={T.disable}
        danger
        onClose={() => setConfirm(false)}
        onConfirm={() => void disableSync().then(() => toast(T.disabled))}
      />
    </>
  );
}
