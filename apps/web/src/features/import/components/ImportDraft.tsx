import { History } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import type { ImportDraft } from '../../../services/import-draft';
import { useLeaveGuard } from '../../../services/leave-guard';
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
 * Back arrow (to `backPath`) and the phone's back gesture ask "Import verwerfen?" while a draft exists
 * (decision 187, like the editor, decision 58). The gesture asks on the page itself (decision 249, `useLeaveGuard`).
 * "Behalten" leaves and keeps the draft, "Verwerfen" removes it and leaves; closing the sheet stays on the page and the
 * next back asks again. Other ways out (links on the page) keep the draft. `pass` runs an intended navigation.
 */
export function useDraftLeaveGuard(active: boolean, backPath: string, discard: () => Promise<void>) {
  const guard = useLeaveGuard({
    active,
    fallbackPath: backPath,
    shouldBlock: ({ nextLocation, historyAction }) => historyAction === 'POP' || nextLocation.pathname === backPath,
  });
  const dialog = (
    <ConfirmDialog
      open={guard.asking}
      title={t.import.draft.askTitle}
      text={t.import.draft.askText}
      cancelLabel={t.import.draft.keep}
      confirmLabel={t.import.draft.discard}
      danger
      onCancel={() => guard.leave()}
      onConfirm={() => guard.leave(discard)}
      // ConfirmDialog also calls onClose after both buttons; `stay` does nothing once leaving
      onClose={guard.stay}
    />
  );
  return { pass: guard.pass, dialog };
}
