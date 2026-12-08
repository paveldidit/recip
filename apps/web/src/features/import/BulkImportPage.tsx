import { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, ScanText, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fmt, plural, t } from '../../i18n';
import { enqueueUrls } from '../../services/import-queue';
import { extractLinks, planUrls, useWorkerConfigured, type UrlPlan } from '../../services/import';
import { Button, Page, PageHeader, TextArea, toast } from '../../ui';
import { JobList } from './components/JobList';

interface LoadedFile {
  name: string;
  urls: string[];
  unresolved: string[];
}

export default function BulkImportPage() {
  const workerConfigured = useWorkerConfigured();
  const [text, setText] = useState('');
  const [files, setFiles] = useState<LoadedFile[]>([]);
  const [plan, setPlan] = useState<UrlPlan>();
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const extracted = useMemo(() => extractLinks(text), [text]);
  const urls = useMemo(() => {
    const all = [...extracted.urls, ...files.flatMap((f) => f.urls)];
    return all;
  }, [extracted.urls, files]);
  const unresolved = useMemo(() => [...new Set([...extracted.unresolved, ...files.flatMap((f) => f.unresolved)])], [extracted.unresolved, files]);

  useEffect(() => {
    let cancelled = false;
    if (urls.length === 0) {
      setPlan(undefined);
      return;
    }
    void planUrls(urls).then((p) => {
      if (!cancelled) setPlan(p);
    });
    return () => {
      cancelled = true;
    };
  }, [urls]);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    const loaded: LoadedFile[] = [];
    for (const file of Array.from(list)) {
      try {
        const r = extractLinks(await file.text(), file.name);
        loaded.push({ name: file.name, urls: r.urls, unresolved: r.unresolved });
        toast(r.urls.length ? fmt(t.import.bulk.fileRead, { n: r.urls.length, name: file.name }) : fmt(t.import.bulk.fileEmpty, { name: file.name }));
      } catch {
        toast(t.import.bulk.fileError, { tone: 'error' });
      }
    }
    setFiles((prev) => [...prev, ...loaded]);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function start() {
    if (!plan || plan.fresh.length === 0) return;
    setBusy(true);
    try {
      await enqueueUrls(urls);
      toast(t.import.bulk.started);
      setText('');
      setFiles([]);
    } finally {
      setBusy(false);
    }
  }

  const dupCount = (reason: 'existing' | 'batch' | 'queued') => plan?.duplicates.filter((d) => d.reason === reason).length ?? 0;

  return (
    <Page>
      <PageHeader title={t.import.bulk.title} back="/import" />
      <p className="mb-4 text-muted">{t.import.bulk.intro}</p>

      <TextArea
        label={t.import.bulk.textLabel}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.import.bulk.textPlaceholder}
        rows={6}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />

      <div className="mt-3">
        <input
          ref={fileInput}
          type="file"
          multiple
          accept=".txt,.json,.csv,.tsv,.html,.htm,.md,text/*,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
        <Button variant="secondary" icon={FileUp} onClick={() => fileInput.current?.click()}>
          {t.import.bulk.pickFile}
        </Button>
        <p className="meta mt-1">{t.import.bulk.fileHint}</p>
        {files.length > 0 && (
          <ul className="mt-2 space-y-1">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex min-h-11 items-center gap-2 rounded-control bg-surface px-3">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{f.name}</span>
                <span className="meta">{f.urls.length}</span>
                <button
                  type="button"
                  aria-label={t.common.delete}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted"
                  onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                >
                  <X size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(plan || unresolved.length > 0) && (
        <section className="mt-6 rounded-card bg-surface p-4" aria-label={t.import.bulk.previewTitle}>
          <h2 className="section-title">{t.import.bulk.previewTitle}</h2>
          {plan && (
            <ul className="mt-2 space-y-1 text-[0.95rem]">
              <li className="font-bold">{plural(t.import.bulk.newLinks, plan.fresh.length)}</li>
              {dupCount('existing') > 0 && <li className="text-muted">{plural(t.import.bulk.duplicateExisting, dupCount('existing'))}</li>}
              {dupCount('batch') > 0 && <li className="text-muted">{plural(t.import.bulk.duplicateBatch, dupCount('batch'))}</li>}
              {dupCount('queued') > 0 && <li className="text-muted">{plural(t.import.bulk.duplicateQueued, dupCount('queued'))}</li>}
              {plan.invalid.length > 0 && <li className="text-muted">{plural(t.import.bulk.invalid, plan.invalid.length)}</li>}
              {plan.kptncook.length > 0 && <li className="text-warning">{plural(t.import.bulk.kptncook, plan.kptncook.length)}</li>}
            </ul>
          )}
          {plan && plan.kptncook.length > 0 && <p className="meta mt-2">{t.import.bulk.kptncookHint}</p>}

          {unresolved.length > 0 && (
            <div className="mt-3 rounded-control bg-warning-soft p-3 text-warning">
              <p className="font-bold">{plural(t.import.bulk.unresolvedTitle, unresolved.length)}</p>
              <p className="mt-1 text-[0.95rem]">{t.import.bulk.unresolvedText}</p>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {unresolved.slice(0, 5).map((title) => (
                  <li key={title}>{title}</li>
                ))}
              </ul>
              {unresolved.length > 5 && <p className="mt-1 text-sm">{fmt(t.import.bulk.unresolvedMore, { n: unresolved.length - 5 })}</p>}
            </div>
          )}
          {((plan && plan.kptncook.length > 0) || unresolved.length > 0) && (
            <Link to="/import/screenshots-batch" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-control bg-accent-soft px-4 font-semibold text-accent-strong">
              <ScanText size={20} aria-hidden />
              {t.import.providers.screenshotsBatch.label}
            </Link>
          )}
        </section>
      )}

      {plan && plan.fresh.length === 0 && urls.length > 0 && <p className="mt-4 text-muted">{t.import.bulk.nothing}</p>}

      {workerConfigured === false && (
        <p className="mt-4 rounded-control bg-warning-soft p-3 text-warning">
          {t.import.hub.workerMissingTitle}{' '}
          <Link to="/settings" className="font-bold underline">
            {t.import.hub.workerMissingAction}
          </Link>
        </p>
      )}

      <div className="mt-4">
        <Button size="lg" block disabled={!plan || plan.fresh.length === 0 || busy || workerConfigured === false} onClick={() => void start()}>
          {plural(t.import.bulk.start, plan?.fresh.length ?? 0)}
        </Button>
      </div>

      <section className="mt-8" aria-label={t.import.bulk.queueTitle}>
        <JobList kind="url" />
      </section>

      <section className="mt-8 rounded-card bg-surface p-4">
        <h2 className="font-bold">{t.import.bulk.exportHelpTitle}</h2>
        <p className="meta mt-1">{t.import.bulk.exportHelpText}</p>
      </section>
    </Page>
  );
}
