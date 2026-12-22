import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { t } from '../../i18n';
import { SHEET_MAX_ENTRIES } from '../../domain/changelog';
import { markChangelogSeen, useUnseenChangelog, type ChangelogEntry } from '../../services/changelog';
import { summarizeJobs, useImportJobs } from '../../services/import-queue';
import { useOnboardingDone } from '../../services/setup';
import { Button, Sheet } from '../../ui';
import { onboardingSkipped } from '../onboarding/OnboardingGuard';
import { ChangelogEntries } from './ChangelogEntries';

export const CHANGELOG_PATH = '/changelog';

/**
 * "Neu in reciP" once after an update (decision 268). Waits for the start page: never in cooking mode, during the
 * onboarding or while the import queue is working. Closing in any way marks the entries as seen.
 */
export function ChangelogPrompt() {
  const unseen = useUnseenChangelog();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onboardingDone = useOnboardingDone();
  const jobs = useImportJobs();
  /** Entries of the open sheet; kept while it closes so the text stays put. */
  const [shown, setShown] = useState<ChangelogEntry[] | null>(null);
  const [open, setOpen] = useState(false);
  const [handled, setHandled] = useState(false);

  const importBusy = !jobs || (() => {
    const s = summarizeJobs(jobs);
    return s.waiting + s.running > 0;
  })();
  const ready = pathname === '/' && (onboardingDone === true || onboardingSkipped()) && !importBusy;

  useEffect(() => {
    if (handled || !ready || !unseen || unseen.length === 0) return;
    setHandled(true);
    setShown(unseen);
    setOpen(true);
  }, [handled, ready, unseen]);

  if (!shown) return null;
  const close = () => {
    setOpen(false);
    void markChangelogSeen();
  };
  const visible = shown.slice(0, SHEET_MAX_ENTRIES);
  const more = shown.length > visible.length;
  return (
    <Sheet
      open={open}
      onClose={close}
      title={t.changelog.sheetTitle}
      footer={
        <div className="flex flex-wrap gap-2 pb-1">
          {more && (
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                close();
                navigate(CHANGELOG_PATH);
              }}
            >
              {t.changelog.all}
            </Button>
          )}
          <Button className="flex-1" onClick={close}>
            {t.common.close}
          </Button>
        </div>
      }
    >
      <ChangelogEntries entries={visible} />
    </Sheet>
  );
}
