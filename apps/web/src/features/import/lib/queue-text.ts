import { fmt, t } from '../../../i18n';
import type { JobSummary } from '../../../services/import-queue';

type Counts = Pick<JobSummary, 'total' | 'waiting' | 'running' | 'done' | 'review' | 'duplicate' | 'failed'>;

export const isQueueActive = (s: Counts) => s.waiting + s.running > 0;

/**
 * "2 von 5 fertig" – only while something waits or runs and there is more than one job.
 * A single job or a finished queue gets no counter (feedback round 2: the counter stayed
 * at "1 von 1 fertig" until the list was cleared and said nothing about the outcome).
 */
export function queueProgress(s: Counts & { finished: number }): string | undefined {
  if (!isQueueActive(s) || s.total < 2) return undefined;
  return fmt(t.import.queue.summary, { done: s.finished, total: s.total });
}

/** Outcome of a finished queue: "2 importiert · 1 zu prüfen · 1 fehlgeschlagen". */
export function queueResult(s: Counts): string {
  const d = t.import.queue.summaryDetail;
  return [
    s.done && fmt(d.imported, { n: s.done }),
    s.review && fmt(d.review, { n: s.review }),
    s.duplicate && fmt(d.duplicate, { n: s.duplicate }),
    s.failed && fmt(d.failed, { n: s.failed }),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** What is still open while the queue runs: "1 wartend · 2 läuft · 1 fehlgeschlagen". */
export function queueDetail(s: Counts): string {
  const d = t.import.queue.summaryDetail;
  return [
    s.waiting && fmt(d.waiting, { n: s.waiting }),
    s.running && fmt(d.running, { n: s.running }),
    s.review && fmt(d.review, { n: s.review }),
    s.duplicate && fmt(d.duplicate, { n: s.duplicate }),
    s.failed && fmt(d.failed, { n: s.failed }),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** One line for places that do not list the jobs (import overview): state of a single job, progress, or outcome. */
export function queueLine(s: Counts & { finished: number }): string {
  if (s.total === 1) {
    const one = t.import.queue.single;
    if (s.running) return one.running;
    if (s.waiting) return one.queued;
    if (s.review) return one.review;
    if (s.duplicate) return one.duplicate;
    if (s.failed) return one.failed;
    return one.imported;
  }
  return queueProgress(s) ?? queueResult(s);
}
