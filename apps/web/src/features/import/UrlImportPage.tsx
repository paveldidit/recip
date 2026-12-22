import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ClipboardPaste, ImagePlus, Loader2, MessageSquareText, ScanText, Settings } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { findUrl, type ImportedRecipe } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import {
  fetchUrlRecipe,
  importUrl,
  isHttpUrl,
  isKptnCookUrl,
  isChatShareUrl,
  isSocialVideoUrl,
  recognizeScreenshotsWithPhotos,
  saveLinkWithScreenshots,
  useWorkerConfigured,
  type UrlImportOutcome,
} from '../../services/import';
import type { ClassifiedLine, LineKind } from '../../services/import-lib/classify-lines';
import type { OcrProgress as OcrStatus } from '../../services/ocr';
import type { ScreenshotPhoto } from '../../services/screenshot-photos';
import { usePastedImages } from '../../services/clipboard';
import { draftFiles, useImportDraft } from '../../services/import-draft';
import { useHideBottomNav } from '../../app/chrome';
import { useStillHere } from '../../app/still-here';
import { Button, Page, PageHeader, TextField, toast } from '../../ui';
import { BottomBar } from '../../ui/BottomBar';
import { cx } from '../../ui/cx';
import { DraftNotice, useDraftLeaveGuard } from './components/ImportDraft';
import { DuplicateWarning } from './components/DuplicateWarning';
import { LineAssignment } from './components/LineAssignment';
import { forLink, linkAssignment, updateForced } from './lib/link-form';
import { OcrProgress, ocrErrorText } from './components/OcrProgress';
import { ScreenshotPicker, usePickedImages } from './components/ScreenshotPicker';

/** Accepts pasted text / "www.…" and returns a clean https link when there is one. */
const cleanInput = (raw: string): string => findUrl(raw) ?? raw.trim();

type State =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'ocr' }
  | {
      phase: 'assign';
      recipe: ImportedRecipe;
      lines: ClassifiedLine[];
      photos: ScreenshotPhoto[];
      replaceId?: string;
      /** Lines marked "Im Link" that were set to "Zubereitung" again: their step is appended (decision 218). */
      forced: ReadonlySet<number>;
    }
  | { phase: 'done'; outcome: Exclude<UrlImportOutcome, { kind: 'saved' }> };

/** Link import with screenshots: a line can only be a step or be ignored (ingredients come from the link). */
const LINK_KINDS: LineKind[] = ['step', 'ignore'];

export default function UrlImportPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const workerConfigured = useWorkerConfigured();
  const [value, setValue] = useState(() => cleanInput(params.get('url') ?? ''));
  const [state, setState] = useState<State>({ phase: 'idle' });
  const [touched, setTouched] = useState(false);
  const autoStarted = useRef(false);
  const { images, setImages, addFiles } = usePickedImages();
  const [shotsOpen, setShotsOpen] = useState(false);
  const [progress, setProgress] = useState<OcrStatus>();
  const [shotError, setShotError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const abort = useRef<AbortController | undefined>(undefined);
  const field = useRef<HTMLInputElement>(null);
  /** A restored draft whose recognition ran: start it again once the import service is known (decision 186). */
  const [rerun, setRerun] = useState(false);
  /** "Überschreiben" was chosen for this recipe id; kept in the draft, dropped when the link changes (decision 197). */
  const [overwrite, setOverwrite] = useState<string>();

  // another shared link starts something new: the older draft is dropped (the same link keeps it, e.g. after Android closed the app)
  const sharedUrl = cleanInput(params.get('url') ?? '');
  const draftImages = useMemo(() => images.map((i) => i.file), [images]);
  const draft = useImportDraft(
    'url',
    { url: value, images: draftImages, step: state.phase === 'idle' || state.phase === 'done' ? 'pick' : 'recognize', ...(overwrite ? { replaceId: overwrite } : {}) },
    {
      accept: (d) => !sharedUrl || d.url === sharedUrl,
      onRestore: (d) => {
        if (d.url) setValue(d.url);
        if (d.replaceId) setOverwrite(d.replaceId);
        addFiles(draftFiles(d));
        setShotsOpen(true);
        if (d.step === 'recognize' && d.url) setRerun(true);
      },
    },
  );
  const hasDraft = images.length > 0;
  useHideBottomNav(hasDraft);
  const guard = useDraftLeaveGuard(hasDraft, '/import', draft.discard);

  const url = cleanInput(value);
  const valid = isHttpUrl(url);
  const kptn = valid && isKptnCookUrl(url);
  const social = valid && isSocialVideoUrl(url);
  /** A link to an AI-chat conversation: not loaded, the card points to the chat import (decision 227). */
  const chatLink = valid && isChatShareUrl(url);
  const loading = state.phase === 'loading' || state.phase === 'ocr';
  const outcome = state.phase === 'done' ? state.outcome : undefined;
  // KptnCook links deliver only the first steps: the screenshot section is open right away (decision 177)
  useEffect(() => {
    if (kptn) setShotsOpen(true);
  }, [kptn]);
  const assign = state.phase === 'assign' ? state : undefined;
  const linked = useMemo(() => (assign ? linkAssignment(assign.recipe.steps, assign.lines, assign.forced) : undefined), [assign]);
  usePastedImages((files) => addFiles(files), state.phase === 'idle' || state.phase === 'done');

  /** false once the user has left the page, even while the next page still loads: then a finished import only shows a toast (U16). */
  const stillHere = useStillHere();
  useEffect(() => () => abort.current?.abort(), []);

  /** Link + screenshots: load the link without saving, read the screenshots, then the assignment (decision 178). */
  const runWithShots = useCallback(
    async (target: string, replaceId?: string) => {
      setShotError(undefined);
      setState({ phase: 'loading' });
      const fetched = await fetchUrlRecipe(target, replaceId ? { replaceId } : {});
      if (!stillHere()) return;
      if (fetched.kind !== 'fetched') {
        setState({ phase: 'done', outcome: fetched });
        return;
      }
      setProgress(undefined);
      setState({ phase: 'ocr' });
      abort.current = new AbortController();
      const result = await recognizeScreenshotsWithPhotos(
        images.map((i) => i.file),
        setProgress,
        abort.current.signal,
      );
      if (!stillHere()) return;
      if (result.kind !== 'recognized') {
        const message = ocrErrorText(result.kind);
        if (message) setShotError(message);
        setState({ phase: 'idle' });
        return;
      }
      setState({
        phase: 'assign',
        recipe: fetched.recipe,
        lines: forLink(result.lines),
        photos: result.photos,
        forced: new Set(),
        ...(fetched.replaceId ? { replaceId: fetched.replaceId } : {}),
      });
    },
    [images, stillHere],
  );

  const run = useCallback(
    async (target: string, replaceId?: string) => {
      if (isChatShareUrl(target)) return;
      if (images.length > 0) return runWithShots(target, replaceId);
      setState({ phase: 'loading' });
      const outcome = await importUrl(target, replaceId ? { replaceId } : {});
      if (!stillHere()) {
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
    [navigate, images.length, runWithShots, stillHere],
  );

  async function saveWithShots() {
    if (!assign || !linked) return;
    setSaving(true);
    try {
      const rec = await saveLinkWithScreenshots(assign.recipe, linked.shotSteps, assign.photos, assign.replaceId, linked.forceAppend);
      await draft.discard();
      guard.leaving.current = true;
      navigate(`/recipes/${rec.id}/edit?review=1`, { replace: true });
    } catch {
      setSaving(false);
      setShotError(t.import.url.shots.saveFailed);
    }
  }

  function setLineKind(index: number, kind: LineKind) {
    if (!assign || !linked) return;
    setState({
      ...assign,
      lines: assign.lines.map((l, i) => (i === index ? { ...l, kind } : l)),
      forced: updateForced(assign.forced, index, kind, linked.inLink),
    });
  }

  // Shared links arrive prefilled (Android share target): start right away.
  useEffect(() => {
    if (autoStarted.current || workerConfigured === undefined) return;
    const initial = cleanInput(params.get('url') ?? '');
    // a shared KptnCook link waits: screenshots of the missing steps can be added first (decision 177)
    if (initial && isHttpUrl(initial) && workerConfigured && !isKptnCookUrl(initial) && !isChatShareUrl(initial)) {
      autoStarted.current = true;
      void run(initial);
    }
  }, [params, run, workerConfigured]);

  // restored after the recognition had started: run it again (the assignment is not stored)
  useEffect(() => {
    if (!rerun || workerConfigured === undefined || images.length === 0) return;
    setRerun(false);
    if (workerConfigured && isHttpUrl(cleanInput(value))) void run(cleanInput(value), overwrite);
  }, [rerun, workerConfigured, images.length, value, run, overwrite]);

  async function discardDraft() {
    await draft.discard();
    abort.current?.abort();
    setImages([]);
    setValue('');
    setOverwrite(undefined);
    setTouched(false);
    setShotError(undefined);
    setState({ phase: 'idle' });
  }

  /** "Verwerfen" in the duplicate warning: the import stops, nothing is saved. */
  async function discardAndLeave() {
    await discardDraft();
    guard.leaving.current = true;
    navigate('/import', { replace: true });
  }

  /** The bar at the bottom: link plus the picked screenshots. */
  function importFromBar() {
    setTouched(true);
    if (!valid) {
      field.current?.focus();
      field.current?.scrollIntoView({ block: 'center' });
      return;
    }
    if (!loading) void run(url);
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      setValue(cleanInput(text));
      setOverwrite(undefined);
      setState({ phase: 'idle' });
    } catch {
      toast(t.import.url.pasteFailed, { tone: 'error' });
    }
  }

  if (assign && linked) {
    const { merge, inLink } = linked;
    const linkSteps = assign.recipe.steps.filter((x) => x.trim());
    const repeats = merge.repeatOf.filter((x) => x !== undefined).length;
    return (
      <Page>
        <PageHeader title={t.import.url.title} back="/import" />
        <div className="space-y-6">
          <p className="font-semibold">{plural(t.import.url.shots.fetched, linkSteps.length, { title: assign.recipe.title })}</p>
          <LineAssignment
            lines={assign.lines}
            onKind={setLineKind}
            kinds={LINK_KINDS}
            hint={inLink.size > 0 ? `${t.import.url.shots.assignHint} ${t.import.url.shots.inLinkHint}` : t.import.url.shots.assignHint}
            lockedSteps={linkSteps}
            inLink={inLink}
          />
          <section aria-labelledby="new-steps-title">
            <h2 id="new-steps-title" className="section-title">
              {t.import.url.shots.newTitle}
            </h2>
            {merge.appended > 0 ? (
              <>
                <p className="meta mb-2">{t.import.url.shots.newHint}</p>
                <ol start={linkSteps.length + 1} className="list-decimal space-y-1.5 pl-6 text-[0.95rem]" data-testid="new-steps">
                  {merge.steps.slice(merge.linkCount).map((text, i) => (
                    <li key={i}>{text}</li>
                  ))}
                </ol>
              </>
            ) : (
              <p role="note" className="rounded-control bg-warning-soft p-3 text-sm text-warning">
                {t.import.url.shots.noneNew}
              </p>
            )}
            {repeats > 0 && <p className="meta mt-2">{plural(t.import.url.shots.repeats, repeats)}</p>}
          </section>
          {shotError && (
            <p role="alert" className="rounded-control bg-danger-soft p-3 text-danger">
              {shotError}
            </p>
          )}
          <div className="space-y-2">
            <Button size="lg" block disabled={saving} onClick={() => void saveWithShots()}>
              {saving ? t.import.url.shots.saving : t.import.url.shots.save}
            </Button>
            <Button variant="ghost" block className="mt-4" disabled={saving} onClick={() => setState({ phase: 'idle' })}>
              {t.import.url.shots.back}
            </Button>
          </div>
        </div>
        {guard.dialog}
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title={t.import.url.title} back="/import" />
      {draft.restored && <DraftNotice draft={draft.restored} onDiscard={() => void discardDraft()} />}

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
          ref={field}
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
            setOverwrite(undefined);
            setState({ phase: 'idle' });
          }}
          onBlur={() => setTouched(true)}
          hint={touched && !valid ? <span className="text-danger">{value.trim() ? t.import.url.invalid : t.import.url.empty}</span> : undefined}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" icon={ClipboardPaste} onClick={() => void paste()}>
            {t.import.url.paste}
          </Button>
          {/* flex-1: one line while both fit, "Importieren" moves below only with large text */}
          <Button type="submit" block className="flex-1" disabled={loading || workerConfigured === false || chatLink}>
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
        {social && !outcome && <p className="meta">{t.import.url.socialTry}</p>}
      </form>

      {chatLink && (
        <div className="mt-4 rounded-card bg-accent-soft p-4 text-accent-strong" role="note">
          <p className="font-bold">{t.import.url.chatLinkTitle}</p>
          <p className="mt-1 text-[0.95rem]">{t.import.url.chatLinkText}</p>
          <Link to="/import/chat" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-4 font-semibold text-on-accent">
            <MessageSquareText size={20} aria-hidden />
            {t.import.url.toChat}
          </Link>
        </div>
      )}

      {/* right below the link, before the text recognition starts: below the screenshots it was overlooked (decision 196) */}
      {outcome?.kind === 'duplicate' && (
        <DuplicateWarning
          title={outcome.existing.title}
          onOverwrite={() => {
            setOverwrite(outcome.existing.id);
            void run(url, outcome.existing.id);
          }}
          onDiscard={() => void discardAndLeave()}
        />
      )}

      {state.phase === 'ocr' && <OcrProgress className="mt-4" role="status" progress={progress} onCancel={() => abort.current?.abort()} />}

      {workerConfigured !== false && state.phase !== 'ocr' && (
        <section className="mt-4 rounded-card border border-border px-4">
          <button
            type="button"
            aria-expanded={shotsOpen}
            onClick={() => setShotsOpen((o) => !o)}
            className="flex min-h-12 w-full items-center gap-2 text-left font-semibold"
          >
            <ImagePlus size={20} aria-hidden />
            <span className="flex-1">{t.import.url.shots.toggle}</span>
            <ChevronDown size={20} aria-hidden className={cx('transition-transform', shotsOpen && 'rotate-180')} />
          </button>
          {!shotsOpen && images.length > 0 && <p className="meta pb-3">{plural(t.import.url.shots.count, images.length)}</p>}
          {shotsOpen && (
            <div className="space-y-4 pb-4">
              <p className="text-[0.95rem]">{kptn ? t.import.url.kptncookTry : t.import.url.shots.intro}</p>
              {shotError && (
                <p role="alert" className="rounded-control bg-danger-soft p-3 text-danger">
                  {shotError}
                </p>
              )}
              <ScreenshotPicker images={images} onAdd={addFiles} onChange={setImages} />
              {images.length > 0 && <p className="rounded-control bg-bg px-3 py-2 text-sm">{t.import.screenshot.firstTimeHint}</p>}
            </div>
          )}
        </section>
      )}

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

      {hasDraft && state.phase !== 'ocr' && state.phase !== 'loading' && (
        <BottomBar bare>
          <Button size="lg" block disabled={workerConfigured === false} onClick={importFromBar}>
            {plural(t.import.url.shots.importBar, images.length)}
          </Button>
        </BottomBar>
      )}
      {guard.dialog}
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
