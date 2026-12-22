import { ChevronRight, Inbox, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '../../i18n';
import { summarizeJobs, useImportJobs } from '../../services/import-queue';
import { useInboxRecipes, useWorkerConfigured } from '../../services/import';
import { Badge, Page, PageHeader } from '../../ui';
import { queueLine } from './lib/queue-text';
import { importProviders, providerIcon } from './providers';

export default function ImportHubPage() {
  const workerConfigured = useWorkerConfigured();
  const inbox = useInboxRecipes();
  const jobs = useImportJobs() ?? [];
  const summary = summarizeJobs(jobs);
  const active = summary.waiting + summary.running;

  return (
    <Page>
      <PageHeader title={t.import.hub.title} subtitle={t.import.hub.subtitle} />

      {workerConfigured === false && (
        <div className="mb-4 rounded-card bg-warning-soft p-4 text-warning">
          <p className="font-bold">{t.import.hub.workerMissingTitle}</p>
          <p className="mt-1 text-[0.95rem]">{t.import.hub.workerMissingText}</p>
          <Link to="/settings" className="mt-2 inline-flex min-h-11 items-center gap-1 font-bold underline">
            <Settings size={18} aria-hidden />
            {t.import.hub.workerMissingAction}
          </Link>
        </div>
      )}

      <ul className="space-y-2">
        {importProviders.list().map((p) => {
          const Icon = providerIcon(p.icon);
          return (
            <li key={p.id}>
              <Link to={p.route} className="flex min-h-14 items-center gap-2.5 rounded-card bg-surface py-3 pl-3 pr-2 active:brightness-95">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
                  <Icon size={22} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{p.label}</span>
                  <span className="meta block break-words hyphens-auto">{p.description}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>

      <ul className="mt-4 divide-y divide-divider">
        <li>
          <Link to="/import/inbox" className="flex min-h-14 items-center gap-4 py-3">
            <Inbox size={22} className="text-accent-strong" aria-hidden />
            <span className="flex-1">
              <span className="block font-semibold">{t.import.hub.inbox}</span>
              <span className="meta block">{t.import.hub.inboxHint}</span>
            </span>
            {inbox && inbox.length > 0 && <Badge tone="warning">{inbox.length}</Badge>}
            <ChevronRight size={20} className="text-muted" aria-hidden />
          </Link>
        </li>
        {summary.total > 0 && (
          <li>
            <Link to="/import/bulk" className="flex min-h-14 items-center gap-4 py-3">
              <span className="flex-1">
                <span className="block font-semibold">{t.import.hub.queue}</span>
                <span className="meta block">{queueLine(summary)}</span>
              </span>
              {active > 0 && <Badge>{active}</Badge>}
              <ChevronRight size={20} className="text-muted" aria-hidden />
            </Link>
          </li>
        )}
      </ul>
    </Page>
  );
}
