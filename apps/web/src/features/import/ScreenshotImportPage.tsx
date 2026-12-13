import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ScanText, Sparkles, TriangleAlert } from 'lucide-react';
import { realignSteps, type ImportedRecipe } from '@recip/shared';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fmt, plural, t } from '../../i18n';
import { AI_ISSUE, ai, aiErrorCode, useAiCapability } from '../../services/ai';
import { assembleRecipe, findExistingRecipe, recognizeScreenshots, saveScreenshotRecipe, type ExistingMatch } from '../../services/import';
import type { ClassifiedLine, LineKind } from '../../services/import-lib/classify-lines';
import type { OcrProgress } from '../../services/ocr';
import { assignPhotos } from '../../services/import-lib/photo-regions';
import { findScreenshotPhotos, type ScreenshotPhoto } from '../../services/screenshot-photos';
import { Select } from '../../ui/Select';
import { Button, ConfirmDialog, Page, PageHeader, Stepper, TextArea, TextField } from '../../ui';
import { ProgressBar } from '../../ui/ProgressBar';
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

type Step = 'pick' | 'ocr' | 'ai' | 'assign';

let seq = 0;

/** One step per line, as `create` reads the steps field. */
const splitSteps = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

/** A photo found inside the screenshots and the step it belongs to (index into `splitSteps`). */
interface FoundPhoto extends ScreenshotPhoto {
  id: string;
  url: string;
  step?: number;
}

export default function ScreenshotImportPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('pick');
  const [restartAsk, setRestartAsk] = useState(false);
  const { images, setImages, addFiles } = usePickedImages();
  const [progress, setProgress] = useState<OcrProgress>();
  const [error, setError] = useState<string>();
  const [lines, setLines] = useState<ClassifiedLine[]>([]);
  const [title, setTitle] = useState('');
  /** Title as assembled from the lines, while a title line looked misread (cleared once edited). */
  const [unsureTitle, setUnsureTitle] = useState<string>();
  const [servings, setServings] = useState(2);
  const [recognizedServings, setRecognizedServings] = useState<number>();
  const [ingredientsText, setIngredientsText] = useState('');
  /** Ingredient lines whose amount the OCR repair guessed; they keep "Menge geraten" while unchanged. */
  const [guessedLines, setGuessedLines] = useState<string[]>([]);
  const [stepsText, setStepsText] = useState('');
  const [photo, setPhoto] = useState<Blob>();
  const [found, setFound] = useState<FoundPhoto[]>([]);
  /** True when the photos were matched to the steps automatically (their number fitted). */
  const [foundAuto, setFoundAuto] = useState(false);
  /** The steps `found[].step` points into; kept in line while the steps are edited. */
  const foundSteps = useRef<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [aiRecipe, setAiRecipe] = useState<ImportedRecipe>();
  /** A finished recipe with this title exists: the warning at the top waits for "Überschreiben" or "Verwerfen" (decision 196). */
  const [duplicate, setDuplicate] = useState<ExistingMatch>();
  const canAi = useAiCapability('recipe-from-images');
  const abort = useRef<AbortController | undefined>(undefined);
  const crop = useRef<CropToolHandle>(null);
  const urls = useRef<string[]>([]);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  useEffect(
    () => () => {
      abort.current?.abort();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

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
    setAiRecipe(undefined);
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

  function applyLines(next: ClassifiedLine[]) {
    setLines(next);
    const asm = assembleRecipe(next);
    setTitle((prev) => asm.title || prev);
    setUnsureTitle(asm.titleUncertain && asm.title ? asm.title : undefined);
    setIngredientsText(asm.ingredients.join('\n'));
    setGuessedLines(asm.uncertainIngredients);
    updateSteps(asm.steps.join('\n'));
  }

  /** Steps changed: photos stay with their steps (decision 140). */
  function updateSteps(text: string) {
    setStepsText(text);
    const next = splitSteps(text);
    const map = realignSteps(foundSteps.current, next);
    foundSteps.current = next;
    setFound((prev) => prev.map((p) => ({ ...p, step: p.step === undefined ? undefined : map[p.step] })));
  }

  /** Takes over the photos found in the screenshots and matches them to `steps` when their number fits. */
  function takePhotos(photos: ScreenshotPhoto[], steps: string[]) {
    const target = assignPhotos(photos, steps);
    foundSteps.current = steps;
    setFoundAuto(target.some((x) => x !== undefined));
    setFound(
      photos.map((p, i) => {
        const url = URL.createObjectURL(p.blob);
        urls.current.push(url);
        return { ...p, id: `p${++seq}`, url, ...(target[i] !== undefined ? { step: target[i] } : {}) };
      }),
    );
  }

  function setPhotoStep(id: string, step: number | undefined) {
    // one photo per step: a photo that had this step loses it
    setFound((prev) => prev.map((p) => (p.id === id ? { ...p, step } : step !== undefined && p.step === step ? { ...p, step: undefined } : p)));
  }

  async function recognize() {
    setError(undefined);
    setStep('ocr');
    setProgress(undefined);
    abort.current = new AbortController();
    try {
      const blobs = images.map((i) => i.file);
      const result = await recognizeScreenshots(blobs, setProgress, abort.current.signal);
      // photos are placed by the text below them, so they are searched after the OCR (decision 189)
      const photos = result.lines.length > 0 ? await findScreenshotPhotos(blobs, result.layout) : [];
      if (result.lines.length === 0) {
        setError(t.import.screenshot.nothingRecognized);
        setStep('pick');
        return;
      }
      setRecognizedServings(result.servings);
      setServings(result.servings ?? 2);
      foundSteps.current = [];
      setFound([]);
      applyLines(result.lines);
      takePhotos(photos, assembleRecipe(result.lines).steps);
      setStep('assign');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(t.import.screenshot.ocrFailed);
      setStep('pick');
    }
  }

  async function recognizeWithAi() {
    setError(undefined);
    setStep('ai');
    try {
      const blobs = images.map((i) => i.file);
      const [r, photos] = await Promise.all([ai.recipeFromImages(blobs), findScreenshotPhotos(blobs)]);
      setAiRecipe(r);
      setLines([]);
      setTitle(r.title);
      setUnsureTitle(undefined);
      setRecognizedServings(r.servings);
      setServings(r.servings ?? 2);
      setIngredientsText(r.ingredients.map((i) => i.text).join('\n'));
      setGuessedLines([]);
      setStepsText(r.steps.join('\n'));
      takePhotos(photos, splitSteps(r.steps.join('\n')));
      setStep('assign');
    } catch (e) {
      setError(t.ai.errors[aiErrorCode(e)] ?? t.ai.errors.failed);
      setStep('pick');
    }
  }

  function setKind(index: number, kind: LineKind) {
    applyLines(lines.map((l, i) => (i === index ? { ...l, kind } : l)));
  }

  /** `overwrite`: the id the user chose to replace; otherwise the title is compared first (decision 196). */
  async function create(overwrite?: string) {
    const ingredients = ingredientsText.split('\n').map((l) => l.trim()).filter(Boolean);
    const steps = splitSteps(stepsText);
    if (!title.trim()) return setFormError(t.import.screenshot.needTitle);
    if (ingredients.length === 0 && steps.length === 0) return setFormError(t.import.screenshot.needContent);
    setFormError(undefined);
    setSaving(true);
    try {
      let replaceId = overwrite;
      if (!replaceId) {
        const existing = await findExistingRecipe({ title: title.trim() });
        if (existing && !existing.draft) {
          setDuplicate(existing);
          setSaving(false);
          return;
        }
        replaceId = existing?.id;
      }
      setDuplicate(undefined);
      // a frame that was placed but not applied is taken over, not dropped
      const image = (await crop.current?.applyPending()) ?? photo;
      const rec = await saveScreenshotRecipe({
        title,
        servings,
        ingredients: ingredients.map((text) => (guessedLines.includes(text) ? { text, amountUncertain: true } : text)),
        steps,
        ...(image ? { image } : {}),
        ...(aiRecipe ? { base: aiRecipe, extraIssues: [AI_ISSUE] } : {}),
        stepImages: found.flatMap((p) => (p.step !== undefined && p.step < steps.length ? [{ step: p.step, blob: p.blob }] : [])),
        ...(replaceId ? { replaceId } : {}),
      });
      await draft.discard();
      guard.leaving.current = true;
      navigate(`/recipes/${rec.id}/edit?review=1`, { replace: true });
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

      {step === 'ocr' && (
        <div className="space-y-3 py-6">
          <p className="flex items-center gap-2 font-bold">
            <Loader2 size={20} className="animate-spin" aria-hidden />
            {t.import.screenshot.recognizing}
          </p>
          <ProgressBar value={progress?.ratio ?? 0} label={t.import.screenshot.recognizing} />
          <p className="meta">
            {progress && progress.status !== 'loading' ? fmt(t.import.screenshot.progress, { i: progress.index + 1, n: progress.total }) : t.import.screenshot.progressLoading}
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              abort.current?.abort();
            }}
          >
            {t.common.cancel}
          </Button>
        </div>
      )}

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
              setTitle(e.target.value);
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
            <Stepper value={servings} onChange={setServings} label={t.import.screenshot.servingsLabel} />
            {recognizedServings && <span className="meta">{plural(t.import.screenshot.servingsRecognized, recognizedServings)}</span>}
          </div>

          {lines.length > 0 && <LineAssignment lines={lines} onKind={setKind} />}
          {aiRecipe && <p className="meta rounded-control bg-accent-soft p-3 text-accent-strong">{t.ai.hint}</p>}

          <section className="space-y-4">
            <TextArea label={t.import.screenshot.ingredientsLabel} hint={t.import.screenshot.ingredientsHint} rows={7} value={ingredientsText} onChange={(e) => setIngredientsText(e.target.value)} />
            <TextArea label={t.import.screenshot.stepsLabel} hint={t.import.screenshot.stepsHint} rows={9} value={stepsText} onChange={(e) => updateSteps(e.target.value)} />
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
                        onChange={(e) => setPhotoStep(p.id, e.target.value === '' ? undefined : Number(e.target.value))}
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
          setAiRecipe(undefined);
          setStep('pick');
        }}
      />
      {guard.dialog}
    </Page>
  );
}
