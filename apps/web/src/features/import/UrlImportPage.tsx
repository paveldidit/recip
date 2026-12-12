import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Loader2, ScanText, Settings } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { findUrl } from '@recip/shared';
import { fmt, t } from '../../i18n';
import { importUrl, isHttpUrl, isKptnCookUrl, isSocialVideoUrl, useWorkerConfigured, type UrlImportOutcome } from '../../services/import';
import { Button, Page, PageHeader, TextField, toast } from '../../ui';

/** Accepts pasted text / "www.…" and returns a clean https link when there is one. */
const cleanInput = (raw: string): string => findUrl(raw) ?? raw.trim();

type State = { phase: 'idle' } | { phase: 'loading' } | { phase: 'done'; outcome: Exclude<UrlImportOutcome, { kind: 'saved' }> };

export default function UrlImportPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const workerConfigured = useWorkerConfigured();
  const [value, setValue] = useState(() => cleanInput(params.get('url') ?? ''));
  const [state, setState] = useState<State>({ phase: 'idle' });
  const [touched, setTouched] = useState(false);
  const autoStarted = useRef(false);

  const url = cleanInput(value);
  const valid = isHttpUrl(url);
  const kptn = valid && isKptnCookUrl(url);
  const social = valid && isSocialVideoUrl(url);
  const loading = state.phase === 'loading';
  const outcome = state.phase === 'done' ? state.outcome : undefined;

  /** false once the user has left the page: then a finished import only shows a toast (U16). */
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const run = useCallback(
    async (target: string, force = false) => {
      setState({ phase: 'loading' });
      const outcome = await importUrl(target, { force });
      if (!here.current) {
        if (outcome.kind === 'saved') {
          const review = `/recipes/${outcome.recipe.id}/edit?review=1`;
          toast(fmt(t.import.url.savedAway, { title: outcome.recipe.title }), {
            action: { label: t.import.url.open, onClick: () => navigate(review) },
            durationMs: 8000,
          });
        } else if (outcome.kind === 'error') toast(t.import.url.errorTitle, { tone: 'error' });
        return;
      }
      if (outcome.kind === 'saved') {
        navigate(`/recipes/${outcome.recipe.id}/edit?review=1`, { replace: true });
        return;
      }
      setState({ phase: 'done', outcome });
    },
    [navigate],
  );

  // Shared links arrive prefilled (Android share target): start right away.
  useEffect(() => {
    if (autoStarted.current || workerConfigured === undefined) return;
    const initial = cleanInput(params.get('url') ?? '');
    if (initial && isHttpUrl(initial) && workerConfigured) {
      autoStarted.current = true;
      void run(initial);
    }
  }, [params, run, workerConfigured]);

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      setValue(cleanInput(text));
      setState({ phase: 'idle' });
    } catch {
      toast(t.import.url.pasteFailed, { tone: 'error' });
    }
  }

  return (
    <Page>
      <PageHeader title={t.import.url.title} back="/import" />

      <form
        noValidate
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (valid && !loading) void run(url);
        }}
      >
        <TextField
          label={t.import.url.label}
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={t.import.url.placeholder}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setState({ phase: 'idle' });
          }}
          onBlur={() => setTouched(true)}
          hint={touched && !valid ? <span className="text-danger">{value.trim() ? t.import.url.invalid : t.import.url.empty}</span> : undefined}
        />
        <div className="flex gap-2">
          <Button type="button" variant="secondary" icon={ClipboardPaste} onClick={() => void paste()}>
            {t.import.url.paste}
          </Button>
          <Button type="submit" block disabled={loading || workerConfigured === false}>
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" aria-hidden />
                {t.import.url.importing}
              </>
            ) : (
              t.import.url.submit
            )}
          </Button>
        </div>
        {kptn && !outcome && <p className="meta">{t.import.url.kptncookTry}</p>}
        {social && !outcome && <p className="meta">{t.import.url.socialTry}</p>}
      </form>

      {!outcome && !loading && (
        <details className="mt-4 rounded-card bg-surface px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">{t.import.url.howToTitle}</summary>
          <ol className="list-decimal space-y-1.5 pb-4 pl-5 text-[0.95rem]">
            {t.import.url.howTo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </details>
      )}

      {workerConfigured === false && (
        <div className="mt-4 rounded-card bg-warning-soft p-4 text-warning">
          <p className="font-bold">{t.import.hub.workerMissingTitle}</p>
          <Link to="/settings" className="mt-1 inline-flex min-h-11 items-center gap-1 font-bold underline">
            <Settings size={18} aria-hidden />
            {t.import.url.toSettings}
          </Link>
        </div>
      )}

      {outcome?.kind === 'redirect-screenshot' && <ScreenshotCard title={t.import.url.kptncookTitle} text={t.import.url.kptncookText} />}
      {outcome?.kind === 'error' && outcome.code === 'no-recipe-found' && social && <ScreenshotCard title={t.import.url.socialTitle} text={t.import.url.socialText} />}

      {outcome?.kind === 'duplicate' && (
        <div className="mt-4 rounded-card bg-surface p-4">
          <p className="font-bold">{t.import.url.alreadyTitle}</p>
          <p className="mt-1 text-[0.95rem]">{fmt(t.import.url.alreadyText, { title: outcome.existing.title })}</p>
          {outcome.existing.inbox && <p className="meta mt-1">{t.import.url.alreadyInbox}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to={outcome.existing.inbox ? `/recipes/${outcome.existing.id}/edit?review=1` : `/recipes/${outcome.existing.id}`}
              className="inline-flex min-h-11 items-center rounded-control bg-accent px-4 font-semibold text-on-accent"
            >
              {t.import.url.open}
            </Link>
            <Button variant="secondary" onClick={() => void run(url, true)}>
              {t.import.url.importAnyway}
            </Button>
          </div>
        </div>
      )}

      {outcome?.kind === 'error' && !(outcome.code === 'no-recipe-found' && social) && (
        <div className="mt-4 rounded-card bg-danger-soft p-4 text-danger" role="alert">
          <p className="font-bold">{t.import.url.errorTitle}</p>
          <p className="mt-1 text-[0.95rem]">{(t.import.url.errors as Record<string, string>)[outcome.code] ?? t.import.url.errors.unknown}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {outcome.code !== 'worker-not-configured' && outcome.code !== 'unauthorized' && (
              <Button variant="secondary" onClick={() => void run(url)}>
                {t.common.retry}
              </Button>
            )}
            {(outcome.code === 'worker-not-configured' || outcome.code === 'unauthorized') && (
              <Link to="/settings" className="inline-flex min-h-11 items-center rounded-control bg-bg px-4 font-semibold text-text">
                {t.import.url.toSettings}
              </Link>
            )}
            {outcome.code === 'no-recipe-found' && (
              <>
                <Link to="/import/screenshot" className="inline-flex min-h-11 items-center rounded-control bg-bg px-4 font-semibold text-text">
                  {t.import.providers.screenshot.label}
                </Link>
                <Link to="/recipes/new" className="inline-flex min-h-11 items-center rounded-control bg-bg px-4 font-semibold text-text">
                  {t.import.url.manual}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

function ScreenshotCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-4 rounded-card bg-accent-soft p-4 text-accent-strong">
      <p className="font-bold">{title}</p>
      <p className="mt-1 text-[0.95rem]">{text}</p>
      <Link to="/import/screenshot" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-4 font-semibold text-on-accent">
        <ScanText size={20} aria-hidden />
        {t.import.url.toScreenshots}
      </Link>
    </div>
  );
}
