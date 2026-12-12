import { describe, expect, it } from 'vitest';
import { summarizeJobs, type ImportJobStatus } from '../../../services/import-queue';
import { queueLine, queueProgress, queueResult } from './queue-text';

const summary = (...statuses: ImportJobStatus[]) => summarizeJobs(statuses.map((status) => ({ status })));

describe('import queue texts', () => {
  it('shows no counter for a single job, only its state', () => {
    expect(queueProgress(summary('running'))).toBeUndefined();
    expect(queueLine(summary('running'))).toBe('Wird importiert');
    expect(queueLine(summary('review'))).toBe('Importiert, zu prüfen');
    expect(queueLine(summary('failed'))).toBe('Fehlgeschlagen');
  });

  it('counts only while something waits or runs', () => {
    expect(queueProgress(summary('imported', 'failed', 'running'))).toBe('2 von 3 fertig');
    expect(queueProgress(summary('imported', 'review'))).toBeUndefined();
  });

  it('names the outcome once everything is finished', () => {
    const s = summary('imported', 'imported', 'review', 'failed');
    expect(queueResult(s)).toBe('2 importiert · 1 zu prüfen · 1 fehlgeschlagen');
    expect(queueResult(summary('duplicate'))).toBe('1 schon vorhanden');
    expect(queueLine(s)).toBe('2 importiert · 1 zu prüfen · 1 fehlgeschlagen');
  });
});
