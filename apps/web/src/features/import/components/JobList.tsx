import { useState } from 'react';
import { AlertTriangle, Check, CircleDashed, Copy, Loader2, RotateCcw, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';

import { fmt, plural, t } from '../../../i18n';
import { clearJobs, removeJob, retryFailedJobs, retryJob, summarizeJobs, useImportJobs, type ImportJob, type ImportJobStatus } from '../../../services/import-queue';
import { Badge, Button, ConfirmDialog, IconButton } from '../../../ui';
import { ProgressBar } from '../../../ui/ProgressBar';

const statusTone: Record<ImportJobStatus, 'accent' | 'neutral' | 'warning' | 'danger'> = {
  queued: 'neutral',
  running: 'accent',
  imported: 'accent',
  review: 'warning',
  duplicate: 'neutral',
  failed: 'danger',
};
const statusIcon = {
  queued: CircleDashed,
  running: Loader2,
  imported: Check,
  review: AlertTriangle,
  duplicate: Copy,
  failed: X,
} as const;

function jobLabel(job: ImportJob): string {
  if (job.title) return job.title;
  if (job.kind === 'screenshots') return plural(t.import.queue.screenshotJob, job.images?.length ?? 0);
  try {
    const u = new URL(job.url ?? '');
    return `${u.hostname.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname}`;
  } catch {
    return job.url ?? '';
  }
}

function errorText(job: ImportJob): string {
  const code = job.errorCode ?? 'unknown';
  const q = t.import.queue.errors as Record<string, string>;
  const u = t.import.url.errors as Record<string, string>;
  return q[code] ?? u[code] ?? t.import.queue.errors.unknown;
}

/** Status list + progress summary of the persistent import queue. */
export function JobList({ kind }: { kind?: ImportJob['kind'] }) {
  const all = useImportJobs();
  const [confirmClear, setConfirmClear] = useState(false);
  const jobs = (all ?? []).filter((j) => !kind || j.kind === kind);
  if (jobs.length === 0) return null;
  const s = summarizeJobs(jobs);
  const parts = [
    s.waiting && fmt(t.import.queue.summaryDetail.waiting, { n: s.waiting }),
    s.running && fmt(t.import.queue.summaryDetail.running, { n: s.running }),
    s.review && fmt(t.import.queue.summaryDetail.review, { n: s.review }),
    s.duplicate && fmt(t.import.queue.summaryDetail.duplicate, { n: s.duplicate }),
    s.failed && fmt(t.import.queue.summaryDetail.failed, { n: s.failed }),
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      <div className="rounded-card bg-surface p-4">
        <p className="font-semibold">{fmt(t.import.queue.summary, { done: s.finished, total: s.total })}</p>
        <ProgressBar className="mt-2" value={s.total ? s.finished / s.total : 0} label={fmt(t.import.queue.summary, { done: s.finished, total: s.total })} />
        {parts.length > 0 && <p className="meta mt-2">{parts.join(' · ')}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {s.failed > 0 && (
            <Button variant="secondary" size="sm" icon={RotateCcw} onClick={() => void retryFailedJobs()}>
              {t.import.queue.retryFailed}
            </Button>
          )}
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setConfirmClear(true)}>
            {t.import.queue.clear}
          </Button>
        </div>
      </div>

      <ul className="divide-y divide-divider">
        {jobs.map((job) => {
          const Icon = statusIcon[job.status];
          return (
            <li key={job.id} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{jobLabel(job)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone[job.status]}>
                    <Icon size={13} aria-hidden className={job.status === 'running' ? 'animate-spin' : undefined} />
                    {t.import.queue.status[job.status]}
                  </Badge>
                  {job.status === 'failed' && <span className="meta">{errorText(job)}</span>}
                  {job.status === 'queued' && job.attempts > 0 && <span className="meta">{fmt(t.import.queue.attempt, { n: job.attempts + 1 })}</span>}
                </div>
                {(job.status === 'imported' || job.status === 'review') && job.recipeId && (
                  <Link to={`/recipes/${job.recipeId}/edit?review=1`} className="mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-accent-strong">
                    {t.import.queue.openRecipe}
                  </Link>
                )}
                {job.status === 'duplicate' && job.duplicateOf && (
                  <Link to={`/recipes/${job.duplicateOf}`} className="mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-accent-strong">
                    {t.import.queue.openRecipe}
                  </Link>
                )}
              </div>
              {job.status === 'failed' && job.errorCode !== 'redirect-screenshot' && (
                <IconButton icon={RotateCcw} label={t.import.queue.retry} onClick={() => void retryJob(job.id)} />
              )}
              {job.status === 'failed' && job.errorCode === 'redirect-screenshot' && (
                <Link to="/import/screenshot" className="inline-flex min-h-11 items-center rounded-control bg-accent-soft px-3 text-sm font-semibold text-accent-strong">
                  {t.import.providers.screenshot.label}
                </Link>
              )}
              {job.status !== 'running' && <IconButton icon={X} label={t.import.queue.remove} onClick={() => void removeJob(job.id)} />}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={confirmClear}
        title={t.import.queue.clearTitle}
        text={t.import.queue.clearText}
        confirmLabel={t.import.queue.clear}
        danger
        onConfirm={() => void clearJobs()}
        onClose={() => setConfirmClear(false)}
      />
    </div>
  );
}
