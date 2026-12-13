import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ScanText, Sparkles, TriangleAlert } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fmt, plural, t } from '../../i18n';
import { ai, aiErrorCode, useAiCapability } from '../../services/ai';
import { recognizeScreenshotsWithPhotos, saveScreenshotRecipe, type ExistingMatch } from '../../services/import';
import type { OcrProgress as OcrStatus } from '../../services/ocr';
import { findScreenshotPhotos } from '../../services/screenshot-photos';
import { Select } from '../../ui/Select';
import { Button, ConfirmDialog, Page, PageHeader, Stepper, TextArea, TextField } from '../../ui';
import { cx } from '../../ui/cx';
import { CropTool, type CropToolHandle } from '../../ui/CropTool';
import { LineAssignment } from './components/LineAssignment';
import { ScreenshotPicker, usePickedImages } from './components/ScreenshotPicker';
import { usePastedImages } from '../../services/clipboard';
import { takeSharedFiles } from '../../services/shared-files';
import { draftFiles, useImportDraft } from '../../services/import-draft';
import { useHideBottomNav } from '../../app/chrome';
import { BottomBar } from '../../ui/BottomBar';
import { DraftNotice, useDraftLeaveGuard } from './components/ImportDraft';
import { DuplicateWarning } from './components/DuplicateWarning';
import { OcrProgress, ocrErrorText } from './components/OcrProgress';
import { screenshotSaveInput, splitSteps } from './lib/screenshot-form';
import { useScreenshotForm } from './lib/use-screenshot-form';

type Step = 'pick' | 'ocr' | 'ai' | 'assign';

export default function ScreenshotImportPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('pick');
  const [restartAsk, setRestartAsk] = useState(false);
  const { images, setImages, addFiles } = usePickedImages();
  const [progress, setProgress] = useState<OcrStatus>();
  const [error, setError] = useState<string>();
  /** Title, servings, texts and step photos after "Zeilen zuordnen" (decision 206). */
  const screenshotForm = useScreenshotForm();
  const { form } = screenshotForm;
  const { lines, title, unsureTitle, servings, recognizedServings, ingredientsText, stepsText, found, foundAuto, aiRecipe } = form;
  /** The cover photo cut out with the crop tool. */
  const [photo, setPhoto] = useState<Blob>();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();
  /** A finished recipe with this title exists: the warning at the top waits for "Überschreiben" or "Verwerfen" (decision 196). */
  const [duplicate, setDuplicate] = useState<ExistingMatch>();
  const canAi = useAiCapability('recipe-from-images');
  const abort = useRef<AbortController | undefined>(undefined);
  const crop = useRef<CropToolHandle>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  useEffect(() => () => abort.current?.abort(), []);

  usePastedImages((files) => addFiles(files), step === 'pick');

  // Images shared from another app ("Teilen → reciP" on Android).
  const [params, setParams] = useSearchParams();
  const shared = params.has('shared');

  /** A restored draft whose recognition ran: start it again (the assignment is not stored, decision 186). */
  const [rerun, setRerun] = useState(false);
  const draftImages = useMemo(() => images.map((i) => i.file), [images]);
  // the AI is not started again by itself (it costs money and needs the internet): such a draft returns to the pictures
  const draftStep = step === 'ocr' || (step === 'assign' && !aiRecipe) ? 'recognize' : 'pick';
  const draft = useImportDraft(
    'screenshots',
    { images: draftImages, step: draftStep },
    {
      // shared pictures start something new: an older draft is dropped
      accept: () => !shared,
      onRestore: (d) => {
        addFiles(draftFiles(d));
        if (d.step === 'recognize') setRerun(true);
      },
    },
  );
  const hasDraft = images.length > 0;
  useHideBottomNav(hasDraft);
  const guard = useDraftLeaveGuard(hasDraft, '/import', draft.discard);
  useEffect(() => {
    if (!rerun || images.length === 0) return;
    setRerun(false);
    void recognize();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once after the restore
  }, [rerun, images.length]);

  async function discardDraft() {
    await draft.discard();
    abort.current?.abort();
    setImages([]);
    screenshotForm.clearAi();
    setError(undefined);
    setStep('pick');
  }
  const sharedTaken = useRef(false);
  useEffect(() => {
    if (!shared || sharedTaken.current) return;
    sharedTaken.current = true;
    setParams({}, { replace: true });
    void takeSharedFiles().then((files) => addFiles(files));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per share
  }, [shared]);

  async function recognize() {
    setError(undefined);
    setStep('ocr');
    setProgress(undefined);
    abort.current = new AbortController();
    const result = await recognizeScreenshotsWithPhotos(
      images.map((i) => i.file),
      setProgress,
      abort.current.signal,
    );
    if (result.kind !== 'recognized') {
      const message = ocrErrorText(result.kind);
      if (message) setError(message);
      setStep('pick');
      return;
    }
    screenshotForm.recognized(result, result.photos);
    setStep('assign');
  }

  async function recognizeWithAi() {
    setError(undefined);
    setStep('ai');
    try {
      const blobs = images.map((i) => i.file);
      const [r, photos] = await Promise.all([ai.recipeFromImages(blobs), findScreenshotPhotos(blobs)]);
      screenshotForm.fromAi(r, photos);
      setStep('assign');
    } catch (e) {
      setError(t.ai.errors[aiErrorCode(e)] ?? t.ai.errors.failed);
      setStep('pick');
    }
  }

  /** `overwrite`: the id the user chose to replace; otherwise the service compares the title first (decision 196). */
  async function create(overwrite?: string) {
    const check = screenshotSaveInput(form);
    if (check.error) return setFormError(t.import.screenshot[check.error]);
    setFormError(undefined);
    setSaving(true);
    // only set while the warning is open, i.e. when "Überschreiben" was chosen
    setDuplicate(undefined);
    try {
      const result = await saveScreenshotRecipe({
        ...check.input,
        // a frame that was placed but not applied is taken over, not dropped
        image: async () => (await crop.current?.applyPending()) ?? photo,
        ...(overwrite ? { replaceId: overwrite } : {}),
      });
      if (result.kind === 'duplicate') {
        setDuplicate(result.existing);
        setSaving(false);
        return;
      }
      await draft.discard();
      guard.leaving.current = true;
      navigate(`/recipes/${result.recipe.id}/edit?review=1`, { replace: true });
    } catch {
      setFormError(t.import.screenshot.createFailed);
      setSaving(false);
    }
  }

  return (
    <Page>
      <PageHeader title={t.import.screenshot.title} back="/import" />
      {draft.restored && <DraftNotice draft={draft.restored} onDiscard={() => void discardDraft()} />}

      {step === 'pick' && (
        <div className="space-y-4">
          <p className="text-muted">{canAi ? t.import.screenshot.introAi : t.import.screenshot.intro}</p>
          {/* at the top: below the buttons it was hidden by the bottom bar (U14) */}
          {error && (
            <p ref={errorRef} role="alert" tabIndex={-1} className="scroll-mt-24 rounded-control bg-danger-soft p-3 text-danger">
              {error}
            </p>
          )}
          <ScreenshotPicker large images={images} onAdd={addFiles} onChange={setImages} />
          {images.length > 0 && (
            <>
              {canAi && <p className="meta rounded-control bg-accent-soft p-3 text-accent-strong">{t.ai.fromImagesHint}</p>}
              <p className="rounded-control bg-surface px-3 py-2 text-sm">{t.import.screenshot.firstTimeHint}</p>
              {/* the buttons sit in the bar at the bottom, no scrolling up after adding pictures (decision 184) */}
              <BottomBar bare>
                {canAi && (
                  <Button size="lg" block icon={Sparkles} onClick={() => void recognizeWithAi()}>
                    {t.ai.fromImages}
                  </Button>
                )}
                <Button size="lg" block variant={canAi ? 'secondary' : 'primary'} icon={ScanText} onClick={() => void recognize()}>
                  {t.import.screenshot.recognize}
                </Button>
              </BottomBar>
              {/* two buttons may need two rows in the bar: room so the last picture stays reachable */}
              {canAi && <div aria-hidden className="h-16" />}
            </>
          )}
        </div>
      )}

      {step === 'ocr' && <OcrProgress className="py-6" progress={progress} onCancel={() => abort.current?.abort()} />}

      {step === 'ai' && (
        <div className="space-y-3 py-6" role="status">
          <p className="flex items-center gap-2 font-bold">
            <Loader2 size={20} className="animate-spin" aria-hidden />
            {t.ai.working}
          </p>
          <p className="meta">{t.ai.hint}</p>
        </div>
      )}

      {step === 'assign' && (
        <div className="space-y-6">
          {duplicate && (
            <DuplicateWarning
              title={duplicate.title}
              busy={saving}
              onOverwrite={() => void create(duplicate.id)}
              onDiscard={() => {
                void draft.discard().then(() => {
                  guard.leaving.current = true;
                  navigate('/import', { replace: true });
                });
              }}
            />
          )}
          <TextField
            label={t.import.screenshot.titleLabel}
            value={title}
            onChange={(e) => {
              screenshotForm.setTitle(e.target.value);
              setDuplicate(undefined);
            }}
            aria-invalid={unsureTitle === title ? true : undefined}
            className={cx(unsureTitle === title && 'ring-2 ring-warning')}
            hint={
              unsureTitle === title ? (
                <span role="note" className="mt-1 flex items-start gap-1.5 rounded-control bg-warning-soft p-2 text-warning">
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                  {t.import.screenshot.titleUncertain}
                </span>
              ) : undefined
            }
          />

          <div className="flex items-center gap-3">
            <span className="font-semibold">{t.import.screenshot.servingsLabel}</span>
            <Stepper value={servings} onChange={screenshotForm.setServings} label={t.import.screenshot.servingsLabel} />
            {recognizedServings && <span className="meta">{plural(t.import.screenshot.servingsRecognized, recognizedServings)}</span>}
          </div>

          {lines.length > 0 && <LineAssignment lines={lines} onKind={screenshotForm.setLineKind} />}
          {aiRecipe && <p className="meta rounded-control bg-accent-soft p-3 text-accent-strong">{t.ai.hint}</p>}

          <section className="space-y-4">
            <TextArea label={t.import.screenshot.ingredientsLabel} hint={t.import.screenshot.ingredientsHint} rows={7} value={ingredientsText} onChange={(e) => screenshotForm.setIngredientsText(e.target.value)} />
            <TextArea label={t.import.screenshot.stepsLabel} hint={t.import.screenshot.stepsHint} rows={9} value={stepsText} onChange={(e) => screenshotForm.setStepsText(e.target.value)} />
            <p className="meta">{t.import.screenshot.textsChanged}</p>
          </section>

          {found.length > 0 && (
            <section aria-labelledby="step-photos-title">
              <h2 id="step-photos-title" className="section-title">
                {t.import.screenshot.photosTitle}
              </h2>
              <p className="meta mb-3">{foundAuto ? t.import.screenshot.photosAuto : t.import.screenshot.photosManual}</p>
              <ul className="space-y-3">
                {found.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <img src={p.url} alt="" className="aspect-[4/3] w-28 shrink-0 rounded-control bg-surface object-cover" />
                    <div className="min-w-0 flex-1">
                      <Select
                        aria-label={fmt(t.import.screenshot.photoStep, { n: i + 1 })}
                        value={p.step === undefined ? '' : String(p.step)}
                        onChange={(e) => screenshotForm.setPhotoStep(p.id, e.target.value === '' ? undefined : Number(e.target.value))}
                      >
                        <option value="">{t.import.screenshot.photoUnused}</option>
                        {splitSteps(stepsText).map((text, j) => (
                          <option key={j} value={j}>
                            {fmt(t.import.screenshot.photoStepOption, { n: j + 1, text: text.length > 32 ? `${text.slice(0, 30).trimEnd()}…` : text })}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <CropTool ref={crop} images={images} value={photo} onChange={setPhoto} />

          {formError && (
            <p role="alert" className="rounded-control bg-danger-soft p-3 text-danger">
              {formError}
            </p>
          )}
          <div className="space-y-2">
            <Button size="lg" block disabled={saving || !!duplicate} onClick={() => void create()}>
              {saving ? t.import.screenshot.creating : t.import.screenshot.create}
            </Button>
            <Button variant="ghost" block className="mt-4" onClick={() => setRestartAsk(true)}>
              {t.import.screenshot.back}
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={restartAsk}
        title={t.import.screenshot.restartTitle}
        text={t.import.screenshot.restartText}
        confirmLabel={t.import.screenshot.back}
        onClose={() => setRestartAsk(false)}
        onConfirm={() => {
          screenshotForm.clearAi();
          setStep('pick');
        }}
      />
      {guard.dialog}
    </Page>
  );
}
