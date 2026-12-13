import { useRef } from 'react';
import { History } from 'lucide-react';
import { useBlocker } from 'react-router-dom';
import { fmt, t } from '../../../i18n';
import type { ImportDraft } from '../../../services/import-draft';
import { Button, ConfirmDialog } from '../../../ui';

const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** "Angefangener Import": the restored draft, with "Verwerfen" (decision 186). */
export function DraftNotice({ draft, onDiscard }: { draft: ImportDraft; onDiscard: () => void }) {
  return (
    <div role="status" className="mb-4 flex items-start gap-3 rounded-card bg-accent-soft p-4 text-accent-strong">
      <History size={20} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{t.import.draft.title}</p>
        <p className="mt-0.5 text-[0.95rem]">
          {fmt(draft.kind === 'url' ? t.import.draft.restoredUrl : t.import.draft.restoredShots, { when: when(draft.updatedAt) })}
          {draft.step === 'recognize' && ` ${t.import.draft.restarted}`}
        </p>
      </div>
      <Button variant="secondary" aria-label={t.import.draft.discardLabel} onClick={onDiscard}>
        {t.import.draft.discard}
      </Button>
    </div>
  );
}

/**
 * Back arrow (to `backPath`) and the phone's back button ask "Import verwerfen?" while a draft exists
 * (decision 187, like the editor, decision 58). "Behalten" leaves and keeps the draft, "Verwerfen" removes
 * it and leaves; closing the sheet stays on the page. Other ways out (links on the page) keep the draft.
 */
export function useDraftLeaveGuard(active: boolean, backPath: string, discard: () => Promise<void>) {
  /** Set right before an intended navigation (saved recipe) so the guard lets it pass. */
  const leaving = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation, historyAction }) =>
      active && !leaving.current && currentLocation.pathname !== nextLocation.pathname && (historyAction === 'POP' || nextLocation.pathname === backPath),
  );
  const proceed = () => {
    leaving.current = true;
    if (blocker.state === 'blocked') blocker.proceed();
  };
  const dialog = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title={t.import.draft.askTitle}
      text={t.import.draft.askText}
      cancelLabel={t.import.draft.keep}
      confirmLabel={t.import.draft.discard}
      danger
      onCancel={proceed}
      onConfirm={() => {
        leaving.current = true;
        void discard().finally(() => {
          if (blocker.state === 'blocked') blocker.proceed();
        });
      }}
      onClose={() => !leaving.current && blocker.state === 'blocked' && blocker.reset()}
    />
  );
  return { leaving, dialog };
}
